// 새 판이 배포됐는지 확인하고, 앱을 새로 읽는다. (판 번호는 빌드할 때 정해진다)
import { state } from './state.js';

export const VERSION = __APP_VERSION__;
const RESUME = 'tigerhill.resume', TRIED = 'tigerhill.updatedTo';
const get = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* 무시 */ } };

// 놀던 중 화면이 새로 읽혀도(기기가 메모리를 비우거나 새 판이 나왔을 때) 바로 이어서 들어가기 위한 표시
export function markResume(charId) { set(RESUME, charId == null ? null : JSON.stringify({ charId, at: Date.now() })); }
export function takeResume() {
  let r = null;
  try { r = JSON.parse(get(RESUME) || 'null'); } catch { /* 무시 */ }
  markResume(null);
  return r && state.token && Date.now() - r.at < 20 * 60000 ? r.charId : null;
}

async function latest() {
  if (VERSION === 'dev') return null;
  // 답이 늦으면 기다리지 않고 지금 판으로 간다
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 3000);
  try {
    const r = await fetch('version.json', { cache: 'no-store', signal: ac.signal });
    return r.ok ? (await r.json()).version || null : null;
  } catch { return null; } finally { clearTimeout(timer); }
}
// 새 판이 있으면 새로 읽는다(true). 같은 판을 두고 되풀이하지 않게 한 번만 시도한다
export async function updateIfNew(charId = null) {
  const v = await latest();
  if (!v || v === VERSION || get(TRIED) === v) return false;
  set(TRIED, v);
  if (charId != null) markResume(charId);
  try { for (const k of await caches.keys()) await (await caches.open(k)).delete('./'); } catch { /* 저장소를 못 쓰는 환경 */ }      // 저장해 둔 지난 화면으로 되돌아가지 않게
  location.reload();
  return true;
}

export function registerWorker() {
  if (VERSION === 'dev' || !('serviceWorker' in navigator)) return;
  // 처음 들어온 날에도 다음에 바로 열리도록, 받은 파일의 이름을 일꾼에게 알려 적어 두게 한다
  const keep = (to) => {
    const urls = [...new Set([...performance.getEntriesByType('resource').map((r) => r.name), ...[...document.querySelectorAll('script[src],link[rel=stylesheet],link[rel=modulepreload]')].map((e) => e.src || e.href)])].filter((u) => u.includes('/assets/'));
    to?.postMessage({ t: 'keep', urls });
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => keep(navigator.serviceWorker.controller));
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => keep(reg.active)).catch(() => {}));
}

// ------------------------------------------------------------ 앱으로 설치
let prompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
export const isStandalone = () => !!(window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone);
export const canInstall = () => !!prompt;
export async function install() { const p = prompt; prompt = null; try { await p?.prompt(); } catch { /* 무시 */ } }
export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
