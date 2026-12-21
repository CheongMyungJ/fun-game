// 오류 수집: 플레이 중 생긴 스크립트 오류를 서버 기록에 남긴다. 개인 정보는 보내지 않는다.
import { state } from './state.js';

const seen = new Set();
let left = 8;            // 한 번 켜서 보내는 최대 횟수
let gpu = '';

export function setGpuName(name) { gpu = String(name || '').slice(0, 120); }

export function reportError(message, stack = '', where = '') {
  const msg = String(message || '').slice(0, 300);
  if (!msg || left <= 0 || seen.has(msg)) return;
  // 브라우저 확장이나 창 크기 변화 때문에 생기는, 게임과 상관없는 것들
  if (/ResizeObserver|Script error\.?$|chrome-extension|moz-extension/.test(msg + stack)) return;
  seen.add(msg); left--;
  const body = JSON.stringify({ message: msg, stack: String(stack || '').slice(0, 1500), where: where || (state.me ? 'play' : 'title'), gpu, ver: __APP_VERSION__ });
  try { fetch('/api/client-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {}); } catch { /* 무시 */ }
}

export function watchErrors() {
  window.addEventListener('error', (e) => { if (e.message) reportError(e.message, e.error?.stack, `${(e.filename || '').split('/').pop()}:${e.lineno || 0}`); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; reportError(r?.message || String(r), r?.stack, 'promise'); });
}
