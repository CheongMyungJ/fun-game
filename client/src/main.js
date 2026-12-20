// 진입점: 월드 준비 → 로그인/캐릭터 선택 → 접속 → 플레이 → (끊기면) 다시 로그인 화면
import './theme.css';
import './ui/hud.css';
import './ui/panels.css';
import { Game } from './game.js';
import { net } from './net.js';
import { state } from './state.js';
import { runAuthFlow, showAuthMessage } from './ui/auth.js';
import { startClassPreviews, stopClassPreviews } from './ui/classpreview.js';

const loading = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');
const loadingBar = document.getElementById('loading-bar');
function showLoading(text, p = null) {
  loading.classList.remove('hidden');
  loadingText.textContent = text;
  if (p !== null) loadingBar.style.width = Math.round(p * 100) + '%';
}
function hideLoading() { loading.classList.add('hidden'); }

// 모바일에서 전체 화면 + 가로 고정 시도 (지원하지 않는 기기는 조용히 넘어간다)
function tryFullscreen() {
  if (!('ontouchstart' in window)) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || document.fullscreenElement) return;
  try {
    Promise.resolve(req.call(el, { navigationUI: 'hide' }))
      .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
      .catch(() => {});
  } catch { /* 무시 */ }
}

// 화면이 꺼지지 않게
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch { /* 무시 */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.me) keepAwake(); });

// 브라우저 기본 동작 막기 (확대, 길게 눌러 메뉴 등)
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });

async function main() {
  const game = new Game(document.getElementById('game-canvas'), document.getElementById('ui'));
  window.__game = game; game.net = net; game.state = state;
  showLoading('세계를 그리는 중…', 0);
  let initError = null;
  const init = game.init((p) => { loadingBar.style.width = Math.round(p * 100) + '%'; }).catch((e) => { initError = e; console.error(e); });
  await init;
  if (initError) { showLoading('게임을 불러오지 못했습니다. 새로고침해 주세요.'); return; }
  hideLoading();
  document.body.classList.add('has-world');
  game.startTitle();

  let notice = '';
  for (;;) {
    const auth = runAuthFlow();
    startClassPreviews();
    if (notice) showAuthMessage(notice);
    const { charId } = await auth;
    stopClassPreviews();
    tryFullscreen();
    showLoading('접속 중…', 1);
    try {
      await net.connect(state.token, charId);
    } catch (e) {
      notice = e.message || '접속에 실패했습니다.';
      hideLoading();
      continue;
    }
    hideLoading();
    keepAwake();
    notice = await game.play();
  }
}

main();
