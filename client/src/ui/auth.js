// 시작 화면: 로그인/회원가입 → 캐릭터 선택 → 캐릭터 만들기 → 접속
import '../theme.css';
import './auth.css';
import { state, setToken } from '../state.js';
import { api } from '../api.js';
import { CLASSES, CLASS_IDS, SKILLS } from '@shared/classes.js';
import { CHAR_SLOTS, GAME_NAME } from '@shared/constants.js';
import { USER_RE, NAME_RE } from '@shared/protocol.js';
import { h } from './dom.js';

const CLASS_GLYPH = { swordsman: '劍', archer: '弓', mage: '道', assassin: '刺' };
const LAST_CHAR_KEY = 'tigerhill.lastChar';
const LAST_USER_KEY = 'tigerhill.lastUser';

let root = null;       // 화면 뿌리
let stage = null;      // 내용이 바뀌는 영역
let pendingMsg = null; // showAuthMessage 로 받은 안내
let resolveFlow = null;
let busy = false;

// 풍경 배경 (겹겹의 산 능선과 달)
const SCENE = `
<svg class="auth-scene" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="au-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d1524"/><stop offset="0.45" stop-color="#2a2f4a"/><stop offset="0.8" stop-color="#8a4f3e"/><stop offset="1" stop-color="#d98a4e"/>
    </linearGradient>
    <radialGradient id="au-moon" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff6dc"/><stop offset="0.7" stop-color="#ffe9b0"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="600" fill="url(#au-sky)"/>
  <circle cx="330" cy="170" r="150" fill="url(#au-moon)" opacity="0.35"/>
  <circle cx="330" cy="170" r="72" fill="#fff3cf"/>
  <path d="M0 420 C120 360 200 330 300 350 C380 300 470 250 560 300 C640 250 720 270 800 330 C900 290 1010 300 1200 380 L1200 600 L0 600Z" fill="#4a3b52" opacity="0.85"/>
  <path d="M0 470 C100 430 190 400 280 420 C340 330 420 250 470 232 C500 222 520 240 548 262 C620 330 700 400 800 410 C920 400 1040 430 1200 440 L1200 600 L0 600Z" fill="#2c2433"/>
  <path d="M448 244 l10 -30 l6 22 l10 -16 l4 24 Z" fill="#2c2433"/>
  <path d="M0 520 C160 470 300 490 420 500 C560 470 700 500 840 490 C980 470 1100 500 1200 490 L1200 600 L0 600Z" fill="#17131c"/>
  <g fill="#0e0b12">
    <path d="M930 520 l0 -90 l-34 20 l22 -34 l-26 8 l32 -40 l-18 4 l24 -36 l24 36 l-18 -4 l32 40 l-26 -8 l22 34 l-34 -20 l0 90Z"/>
    <path d="M1040 530 l0 -64 l-24 14 l16 -24 l-18 6 l22 -28 l-12 3 l16 -25 l16 25 l-12 -3 l22 28 l-18 -6 l16 24 l-24 -14 l0 64Z"/>
    <path d="M120 540 l0 -72 l-27 16 l18 -27 l-21 7 l26 -32 l-14 3 l18 -29 l18 29 l-14 -3 l26 32 l-21 -7 l18 27 l-27 -16 l0 72Z"/>
  </g>
  <rect y="560" width="1200" height="40" fill="#0b0907"/>
</svg>`;

export function showAuthMessage(text) {
  pendingMsg = text || null;
  if (root) renderNotice();
}

export function runAuthFlow() {
  return new Promise((resolve) => {
    resolveFlow = resolve;
    mount();
    if (state.token) loadCharacters(true);
    else showLogin();
  });
}

function mount() {
  if (root) root.remove();
  stage = h('div', { class: 'auth-stage' });
  root = h('div', { class: 'auth', html: SCENE }, h('div', { class: 'auth-notice hidden' }), stage);
  document.body.appendChild(root);
  renderNotice();
}
function unmount() {
  if (root) { root.remove(); root = null; stage = null; }
}
function renderNotice() {
  const el = root?.querySelector('.auth-notice');
  if (!el) return;
  el.textContent = pendingMsg || '';
  el.classList.toggle('hidden', !pendingMsg);
}
function setStage(...kids) { stage.replaceChildren(...kids); }

function titleBlock(small) {
  return h('div', { class: 'auth-title' + (small ? ' small' : '') },
    h('span', { class: 'auth-seal' }, '虎'),
    h('h1', null, GAME_NAME),
    small ? null : h('p', null, '검은 기운에 물든 산군의 언덕을 되찾아라'));
}

// ------------------------------------------------------------ 로그인 / 회원가입
function showLogin(mode = 'login', errText = '') {
  busy = false;
  const isReg = mode === 'register';
  const err = h('p', { class: 'auth-err' }, errText);
  const user = h('input', { type: 'text', placeholder: '아이디', maxlength: 16, autocomplete: 'username', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', value: localStorage.getItem(LAST_USER_KEY) || '' });
  const pass = h('input', { type: 'password', placeholder: '비밀번호', maxlength: 64, autocomplete: isReg ? 'new-password' : 'current-password' });
  const pass2 = isReg ? h('input', { type: 'password', placeholder: '비밀번호 확인', maxlength: 64, autocomplete: 'new-password' }) : null;
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, isReg ? '가입하고 시작' : '로그인');

  const form = h('form', {
    class: 'auth-card', onsubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      const u = user.value.trim(), p = pass.value;
      if (!USER_RE.test(u)) { err.textContent = '아이디는 영문·숫자·밑줄(_) 4~16자로 적어 주세요.'; return; }
      if (p.length < 6 || p.length > 64) { err.textContent = '비밀번호는 6자 이상으로 적어 주세요.'; return; }
      if (isReg && p !== pass2.value) { err.textContent = '비밀번호 확인이 서로 다릅니다.'; return; }
      busy = true; submit.disabled = true; err.textContent = '';
      submit.textContent = isReg ? '가입하는 중…' : '로그인하는 중…';
      const res = isReg ? await api.register(u, p) : await api.login(u, p);
      busy = false;
      if (!res.ok || !res.token) {
        submit.disabled = false; submit.textContent = isReg ? '가입하고 시작' : '로그인';
        err.textContent = res.error || '요청을 처리하지 못했습니다.';
        return;
      }
      try { localStorage.setItem(LAST_USER_KEY, u); } catch { /* 무시 */ }
      setToken(res.token);
      pendingMsg = null; renderNotice();
      loadCharacters(false);
    },
  },
    h('div', { class: 'auth-tabs' },
      h('button', { type: 'button', class: isReg ? '' : 'on', onclick: () => showLogin('login') }, '로그인'),
      h('button', { type: 'button', class: isReg ? 'on' : '', onclick: () => showLogin('register') }, '회원가입')),
    user, pass, pass2, err, submit,
    h('p', { class: 'auth-hint' }, isReg ? '아이디: 영문·숫자 4~16자 / 비밀번호: 6자 이상' : '처음이라면 회원가입을 눌러 계정을 만드세요.'));

  setStage(h('div', { class: 'auth-login' }, titleBlock(false), form));
}

// ------------------------------------------------------------ 캐릭터 목록
async function loadCharacters(fromSavedToken, selectId) {
  setStage(h('div', { class: 'auth-center' }, titleBlock(false), h('p', { class: 'auth-loading' }, '불러오는 중…')));
  const res = await api.characters();
  if (!res.ok) {
    const network = /연결할 수 없|서버 오류/.test(res.error || '');
    if (fromSavedToken && network) { showRetry(res.error); return; }
    setToken(null);
    showLogin('login', fromSavedToken ? '다시 로그인해 주세요.' : res.error || '캐릭터를 불러오지 못했습니다.');
    return;
  }
  showCharacters(res.characters || [], selectId);
}

function showRetry(text) {
  setStage(h('div', { class: 'auth-center' }, titleBlock(false),
    h('p', { class: 'auth-err' }, text || '서버에 연결할 수 없습니다.'),
    h('div', { class: 'auth-btnrow' },
      h('button', { class: 'btn', onclick: () => { setToken(null); showLogin(); } }, '다른 계정으로'),
      h('button', { class: 'btn primary', onclick: () => loadCharacters(true) }, '다시 시도'))));
}

function previewBox(classId, extraClass) {
  const c = CLASSES[classId];
  return h('div', { class: 'class-preview' + (extraClass ? ' ' + extraClass : ''), 'data-class': classId, style: { '--cc': c ? c.color : '#666' } },
    h('span', { class: 'cp-glyph' }, CLASS_GLYPH[classId] || '?'));
}

function showCharacters(chars, selectId) {
  busy = false;
  const saved = localStorage.getItem(LAST_CHAR_KEY);
  let sel = selectId ?? chars.find((c) => String(c.id) === saved)?.id ?? null;
  if (!chars.some((c) => c.id === sel)) sel = chars[0]?.id ?? null;
  const err = h('p', { class: 'auth-err' });

  const draw = () => {
    const cards = [];
    for (let i = 0; i < CHAR_SLOTS; i++) {
      const c = chars[i];
      if (c) {
        const cls = CLASSES[c.classId];
        cards.push(h('button', { class: 'char-card' + (c.id === sel ? ' sel' : ''), onclick: () => { sel = c.id; draw(); } },
          previewBox(c.classId),
          h('b', null, c.name),
          h('small', null, `Lv.${c.level} ${cls ? cls.name : ''}`)));
      } else {
        cards.push(h('button', { class: 'char-card empty', onclick: () => showCreate(chars) },
          h('div', { class: 'class-preview empty' }, h('span', { class: 'cp-glyph' }, '+')),
          h('b', null, '새 캐릭터'), h('small', null, '빈 자리')));
      }
    }
    const cur = chars.find((c) => c.id === sel);
    setStage(h('div', { class: 'auth-wide' },
      h('div', { class: 'auth-head' }, titleBlock(true), h('h2', null, '캐릭터 선택'),
        h('button', { class: 'btn small', onclick: () => { setToken(null); showLogin(); } }, '로그아웃')),
      h('div', { class: 'char-row' }, cards),
      err,
      h('div', { class: 'auth-foot' },
        cur ? h('button', { class: 'btn small', onclick: () => confirmDelete(cur, chars) }, '삭제') : null,
        h('span', { class: 'auth-foot-info' }, cur ? `${cur.name} · Lv.${cur.level} ${CLASSES[cur.classId]?.name || ''}` : '캐릭터를 만들어 주세요'),
        cur ? h('button', { class: 'btn primary big', onclick: () => enter(cur.id) }, '접속')
          : h('button', { class: 'btn primary big', onclick: () => showCreate(chars) }, '캐릭터 만들기'))));
  };
  draw();
  if (!chars.length) showCreate(chars);
}

function confirmDelete(c, chars) {
  const err = h('p', { class: 'auth-err' });
  const close = () => wrap.remove();
  const del = h('button', {
    class: 'btn primary', onclick: async () => {
      if (busy) return;
      busy = true; del.disabled = true;
      const res = await api.deleteCharacter(c.id);
      busy = false;
      if (!res.ok) { del.disabled = false; err.textContent = res.error || '삭제하지 못했습니다.'; return; }
      close();
      showCharacters(chars.filter((x) => x.id !== c.id));
    },
  }, '삭제');
  const wrap = h('div', { class: 'auth-dlg-wrap', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'auth-dlg' },
      h('h3', null, '캐릭터 삭제'),
      h('p', null, h('b', null, c.name), ` (Lv.${c.level} ${CLASSES[c.classId]?.name || ''}) 을(를) 정말 지울까요? 지운 캐릭터는 되살릴 수 없습니다.`),
      err,
      h('div', { class: 'auth-btnrow' }, h('button', { class: 'btn', onclick: close }, '취소'), del)));
  root.appendChild(wrap);
}

function enter(charId) {
  try { localStorage.setItem(LAST_CHAR_KEY, String(charId)); } catch { /* 무시 */ }
  state.charId = charId;
  pendingMsg = null;
  const done = resolveFlow;
  resolveFlow = null;
  unmount();
  done?.({ charId });
}

// ------------------------------------------------------------ 캐릭터 만들기
function showCreate(chars) {
  busy = false;
  let cls = CLASS_IDS[0];
  const name = h('input', { type: 'text', placeholder: '이름 (한글·영문·숫자 2~10자)', maxlength: 10, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  const err = h('p', { class: 'auth-err' });
  const cardsEl = h('div', { class: 'class-row' });
  const infoEl = h('div', { class: 'class-info' });
  const create = h('button', { class: 'btn primary big' }, '만들기');

  const draw = () => {
    cardsEl.replaceChildren(...CLASS_IDS.map((id) => {
      const c = CLASSES[id];
      return h('button', { type: 'button', class: 'class-card' + (id === cls ? ' sel' : ''), style: { '--cc': c.color }, onclick: () => { cls = id; draw(); } },
        previewBox(id), h('b', null, c.name), h('small', null, c.role));
    }));
    const c = CLASSES[cls];
    infoEl.replaceChildren(
      h('p', null, c.desc),
      h('div', { class: 'class-skills' }, c.skills.map((sid) => h('span', null, h('i', { style: { '--gc': SKILLS[sid].fx?.color || c.color } }, SKILLS[sid].glyph), SKILLS[sid].name))));
    root.dispatchEvent(new CustomEvent('auth-previews'));
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (busy) return;
    const n = name.value.trim();
    if (!NAME_RE.test(n)) { err.textContent = '이름은 한글·영문·숫자 2~10자로 지어 주세요. (띄어쓰기 없이)'; return; }
    busy = true; create.disabled = true; err.textContent = ''; create.textContent = '만드는 중…';
    const res = await api.createCharacter(n, cls);
    busy = false; create.disabled = false; create.textContent = '만들기';
    if (!res.ok) { err.textContent = res.error || '캐릭터를 만들지 못했습니다.'; return; }
    loadCharacters(false, res.character?.id);
  };
  create.addEventListener('click', submit);

  setStage(h('form', { class: 'auth-wide', onsubmit: submit },
    h('div', { class: 'auth-head' }, titleBlock(true), h('h2', null, '캐릭터 만들기'),
      chars.length ? h('button', { type: 'button', class: 'btn small', onclick: () => showCharacters(chars) }, '뒤로')
        : h('button', { type: 'button', class: 'btn small', onclick: () => { setToken(null); showLogin(); } }, '로그아웃')),
    cardsEl, infoEl, err,
    h('div', { class: 'auth-foot' }, name, create)));
  draw();
}
