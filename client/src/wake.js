// 서버 깨우기: 한동안 아무도 없으면 서버가 잠든다. 오류를 보이는 대신 깨어날 때까지 기다렸다가 저절로 이어 간다.
import { showOverlay, hideOverlay } from './ui/overlay.js';

const SOON = 1500;          // 이만큼 안에 답이 오면 아무 말 없이 지나간다
const USUAL = 45;           // 보통 이 안에는 깨어난다(초)
const HINTS = ['오래 비어 있던 언덕에 불을 켜고 있습니다.', '마을 사람들이 하나둘 일어나고 있습니다.', '산군이 기지개를 켭니다. 조금만 더요.', '거의 다 됐습니다. 창을 닫지 말아 주세요.'];

export async function alive(ms) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch('/healthz', { cache: 'no-store', signal: ac.signal }); return r.ok && (await r.json()).ok === true; } catch { return false; } finally { clearTimeout(timer); }
}
// 답이 늦으면 끊지 않고 그대로 두고 화면부터 보인다: 첫 요청이 곧 깨우는 신호다
export async function wakeServer(first = alive(30000)) {
  const quick = await Promise.race([first, new Promise((r) => setTimeout(r, SOON, null))]);
  if (quick === true) return false;
  const from = Date.now(), sec = () => (Date.now() - from) / 1000;
  let shown = '';
  const paint = () => {
    const s = sec(), off = navigator.onLine === false, slow = s > 100;
    const key = off ? 'off' : slow ? 'slow' : 'wake';
    if (key !== shown) {
      shown = key;
      if (off) showOverlay({ title: '인터넷이 끊겨 있습니다', text: '연결되면 저절로 이어집니다.', spin: true });
      else if (slow) showOverlay({ title: '서버가 아직 답하지 않습니다', text: '계속 두드리고 있습니다. 답이 오면 저절로 들어갑니다.', spin: true, buttons: [['화면 다시 읽기', () => location.reload()]] });
      else showOverlay({ title: '서버를 깨우는 중', text: HINTS[0], spin: true, bar: true });
    }
    if (key === 'wake') {
      const el = document.querySelector('#overlay');
      el.querySelector('.ov-bar i').style.width = Math.round((1 - Math.exp(-s / (USUAL * 0.45))) * 100) + '%';
      const hint = HINTS[Math.min(HINTS.length - 1, Math.floor(s / 14))], p = el.querySelector('p');
      if (p.textContent !== hint) p.textContent = hint;
    }
  };
  paint();
  const timer = setInterval(paint, 400);
  try {
    let ok = await first;
    while (!ok) { await new Promise((r) => setTimeout(r, 2000)); ok = await alive(20000); }
  } finally { clearInterval(timer); }
  const bar = document.querySelector('#overlay .ov-bar i');
  if (bar) { bar.style.width = '100%'; await new Promise((r) => setTimeout(r, 350)); }
  hideOverlay();
  return true;
}
