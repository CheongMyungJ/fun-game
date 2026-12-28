// 진입점: 월드 준비 → 로그인/캐릭터 선택 → 접속 → 플레이 → (끝나면) 다시 처음 화면
import './theme.css';
import './ui/hud.css';
import './ui/dosul.css';
import './ui/panels.css';
import { Game } from './game.js';
import { openPanel } from './ui/panels.js';
import { net } from './net.js';
import { state, setToken } from './state.js';
import { runAuthFlow, showAuthMessage } from './ui/auth.js';
import { startClassPreviews, stopClassPreviews } from './ui/classpreview.js';
import { showOverlay } from './ui/overlay.js';
import { uiIcon } from './ui/icons.js';
import { watchErrors, reportError } from './report.js';
import { wakeServer, alive } from './wake.js';
import { loadHead } from './models/realhead.js';
import { loadWear, loadWearTex } from './models/wear.js';
import { registerWorker, updateIfNew, takeResume, markResume } from './version.js';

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
document.addEventListener('visibilitychange', () => {
  if (!state.me) return;
  if (document.visibilityState === 'visible') keepAwake(); else markResume(state.charId);
});

// 브라우저 기본 동작 막기 (확대, 길게 눌러 메뉴 등)
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });

function webglWorks() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

async function main() {
  document.querySelector('#rotate .ph').innerHTML = uiIcon('phone');
  watchErrors();
  registerWorker();
  const knock = alive(30000);          // 세계를 그리는 동안 먼저 두드려 둔다
  if (!webglWorks()) {
    hideLoading();
    showOverlay({ title: '이 기기에서는 게임을 그릴 수 없습니다', text: '브라우저를 최신판으로 올리거나 다른 브라우저(크롬, 사파리, 삼성 인터넷)로 열어 주세요. 설정에서 하드웨어 가속이 꺼져 있다면 켜 주세요.' });
    return;
  }
  showLoading('세계를 그리는 중…', 0);
  let game;
  try {
    game = new Game(document.getElementById('game-canvas'), document.getElementById('ui'));
    window.__game = game; game.open = openPanel; game.net = net; game.state = state;
    // 얼굴과 옷의 바탕. 이것이 없으면 사람을 그릴 수 없으므로 끊기면 몇 번 더 받아 본다
    const get = async (fn) => { for (let i = 0; ; i++) try { return await fn(); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 600 * (i + 1))); } };
    await Promise.all([get(loadHead), get(loadWear), get(loadWearTex)]);
    await game.init((p) => { loadingBar.style.width = Math.round(p * 100) + '%'; });
  } catch (e) {
    console.error(e);
    reportError(e.message, e.stack, 'init');
    hideLoading();
    showOverlay({ title: '게임을 불러오지 못했습니다', text: '다른 앱을 닫고 다시 시도해 주세요.', buttons: [['다시 읽기', () => location.reload(), 'primary']] });
    return;
  }
  document.body.classList.add('has-world');
  game.startTitle();

  let notice = '';
  let resumeId = takeResume();
  if (resumeId === null) hideLoading();
  await wakeServer(knock);
  for (;;) {
    let charId = resumeId;
    const resumed = charId !== null;
    resumeId = null;
    if (await updateIfNew(charId)) return;          // 저장해 둔 화면으로 열렸을 수 있으니, 이어서 들어갈 때도 판을 견준다
    if (!resumed) {
      const auth = runAuthFlow();
      startClassPreviews();
      if (notice) showAuthMessage(notice);
      charId = (await auth).charId;
      stopClassPreviews();
      tryFullscreen();
    }
    state.charId = charId;
    showLoading(resumed ? '이어서 접속하는 중…' : '접속 중…', 1);
    try {
      await net.connect(state.token, charId);
    } catch (e) {
      if (e.code === 'auth') setToken(null);
      notice = resumed ? '' : e.message || '접속에 실패했습니다.';
      hideLoading();
      if (e.code !== 'auth' && await wakeServer()) notice = '';
      continue;
    }
    hideLoading();
    keepAwake();
    markResume(charId);
    notice = await game.play();
    markResume(null);
  }
}

main();
