// 시작 화면: 로그인/회원가입 → 캐릭터 선택 → 캐릭터 만들기 → 접속
import '../theme.css';
import './auth.css';
import { state, setToken, load, store } from '../state.js';
import { api } from '../api.js';
import { CLASSES, CLASS_IDS, SKILLS } from '@shared/classes.js';
import { CHAR_SLOTS, GAME_NAME } from '@shared/constants.js';
import { USER_RE, NAME_RE } from '@shared/protocol.js';
import { h } from './dom.js';
import { mark } from './marks.js';
import { skillArt } from './skillart.js';
import { openFaceRoom } from './facedit.js';
import { encodeFace, firstFace } from '@shared/face.js';
import { lookString, BARE } from '@shared/looks.js';
import { strHash } from '../models/util.js';
import { showRecovery } from './account.js';
import { canInstall, install, isStandalone, isIos } from '../version.js';

const LAST_CHAR_KEY = 'tigerhill.lastChar';
const LAST_USER_KEY = 'tigerhill.lastUser';

let root = null;       // 화면 뿌리
let stage = null;      // 내용이 바뀌는 영역
let pendingMsg = null; // showAuthMessage 로 받은 안내
let resolveFlow = null;
let busy = false;

// 3D 세계를 그릴 수 없을 때의 배경. 처음 불러오는 화면(index.html)의 노을 그림을 함께 쓴다
const SCENE = document.querySelector('#loading .dusk')?.outerHTML.replace('class="dusk"', 'class="auth-scene"').replace(/(id="|url\(#)d/g, '$1au') || '';

// 제목 옆의 붉은 도장: 범 발자국
const SEAL = document.querySelector('#loading .auth-seal')?.innerHTML || '';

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
    small ? h('h1', null, GAME_NAME) : h('h1', null, h('span', null, GAME_NAME), h('i', { class: 'auth-seal', html: SEAL, 'aria-hidden': 'true' })),
    small ? null : h('p', null, '검은 기운에 물든 산군의 언덕을 되찾아라'));
}

// 제목 아래: 접속자 수, 앱 설치 안내. (서버가 잠들어 있었다면 이 요청이 깨운다)
function titleFoot() {
  const online = h('small', { class: 'auth-online' });
  api.status().then((r) => { if (r.ok && r.online > 1) online.textContent = `지금 ${r.online}명이 함께하고 있습니다`; });
  let tip = null;
  if (!isStandalone()) {
    if (canInstall()) tip = h('button', { class: 'btn small', onclick: () => { install(); tip.remove(); } }, '앱으로 설치');
    else if (isIos()) tip = h('small', { class: 'auth-tip' }, '공유 단추 → 「홈 화면에 추가」로 열면 전체 화면으로 즐길 수 있습니다');
  }
  return h('div', { class: 'auth-foot2' }, online, tip);
}

// ------------------------------------------------------------ 로그인 / 회원가입 / 비밀번호 되찾기
const MODES = {
  login: { ok: '로그인', wait: '로그인하는 중…' },
  register: { ok: '가입하고 시작', wait: '가입하는 중…' },
  recover: { ok: '새 비밀번호로 바꾸기', wait: '확인하는 중…' },
};
function showLogin(mode = 'login', errText = '') {
  busy = false;
  const isReg = mode === 'register', isRec = mode === 'recover', fresh = isReg || isRec;
  const err = h('p', { class: 'auth-err' }, errText);
  const user = h('input', { type: 'text', name: 'username', placeholder: '아이디', maxlength: 16, autocomplete: 'username', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', value: isReg ? '' : load(LAST_USER_KEY) || '' });
  const code = isRec ? h('input', { type: 'text', placeholder: '복구 코드 (XXXX-XXXX-XXXX-XXXX)', maxlength: 24, autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false' }) : null;
  const pass = h('input', { type: 'password', name: 'password', placeholder: isRec ? '새 비밀번호' : '비밀번호', maxlength: 64, autocomplete: fresh ? 'new-password' : 'current-password' });
  const pass2 = fresh ? h('input', { type: 'password', placeholder: '비밀번호 확인', maxlength: 64, autocomplete: 'new-password' }) : null;
  const check = (label, href) => {
    const box = h('input', { type: 'checkbox' });
    return { box, el: h('label', { class: 'auth-check' }, box, h('span', null, label), href ? h('a', { href, target: '_blank', rel: 'noopener' }, '보기') : null) };
  };
  const agree1 = isReg ? check('만 14세 이상이며 이용약관에 동의합니다', './terms.html') : null;
  const agree2 = isReg ? check('개인정보 수집·이용에 동의합니다', './privacy.html') : null;
  const submit = h('button', { class: 'btn primary wide', type: 'submit' }, MODES[mode].ok);

  const form = h('form', {
    class: 'auth-card', onsubmit: async (e) => {
      e.preventDefault();
      if (busy) return;
      const u = user.value.trim(), p = pass.value;
      if (!USER_RE.test(u)) { err.textContent = '아이디는 영문·숫자·밑줄(_) 4~16자로 적어 주세요.'; return; }
      if (isRec && code.value.replace(/[^a-z0-9]/gi, '').length !== 16) { err.textContent = '복구 코드 열여섯 자리를 적어 주세요.'; return; }
      if (fresh && p.length < 8) { err.textContent = '비밀번호는 8자 이상으로 적어 주세요.'; return; }
      if (!p) { err.textContent = '비밀번호를 적어 주세요.'; return; }
      if (fresh && p !== pass2.value) { err.textContent = '비밀번호 확인이 서로 다릅니다.'; return; }
      if (isReg && !(agree1.box.checked && agree2.box.checked)) { err.textContent = '약관과 개인정보 수집·이용에 동의해 주세요.'; return; }
      busy = true; submit.disabled = true; err.textContent = '';
      submit.textContent = MODES[mode].wait;
      const res = isReg ? await api.register(u, p) : isRec ? await api.recover(u, code.value.trim(), p) : await api.login(u, p);
      busy = false;
      if (!res.ok || !res.token) {
        submit.disabled = false; submit.textContent = MODES[mode].ok;
        err.textContent = res.error || '요청을 처리하지 못했습니다.';
        return;
      }
      store(LAST_USER_KEY, u);
      setToken(res.token);
      pendingMsg = null; renderNotice();
      if (res.recovery) showRecovery(res.recovery, { title: isRec ? '새 복구 코드' : '복구 코드', onDone: () => loadCharacters(false) });
      else loadCharacters(false);
    },
  },
    h('div', { class: 'auth-tabs' },
      h('button', { type: 'button', class: mode === 'login' ? 'on' : '', onclick: () => showLogin('login') }, '로그인'),
      h('button', { type: 'button', class: isReg ? 'on' : '', onclick: () => showLogin('register') }, '회원가입')),
    user, code, pass, pass2, agree1?.el, agree2?.el, err, submit,
    mode === 'login' ? h('button', { type: 'button', class: 'auth-link', onclick: () => showLogin('recover') }, '비밀번호를 잊었어요')
      : h('p', { class: 'auth-hint' }, isReg ? '아이디: 영문·숫자 4~16자 / 비밀번호: 8자 이상' : '가입할 때 받은 복구 코드로 비밀번호를 새로 정합니다.'));

  setStage(h('div', { class: 'auth-login' }, h('div', { class: 'auth-side' }, titleBlock(false), titleFoot()), form));
}

// ------------------------------------------------------------ 캐릭터 목록
async function loadCharacters(fromSavedToken, selectId) {
  setStage(h('div', { class: 'auth-center' }, titleBlock(false), h('p', { class: 'auth-loading' }, '불러오는 중…')));
  const res = await api.characters();
  if (!res.ok) {
    // 연결 문제라면 로그인 정보를 버리지 않는다
    if (res.offline || res.status >= 500 || res.status === 429) { showRetry(res.error); return; }
    setToken(null);
    showLogin('login', res.status === 401 ? '다시 로그인해 주세요.' : res.error || '캐릭터를 불러오지 못했습니다.');
    return;
  }
  showCharacters(res.characters || [], selectId);
}

function signOut() { api.logout(); setToken(null); showLogin(); }

function showRetry(text) {
  setStage(h('div', { class: 'auth-center' }, titleBlock(false),
    h('p', { class: 'auth-err' }, text || '서버에 연결할 수 없습니다.'),
    h('div', { class: 'auth-btnrow' },
      h('button', { class: 'btn', onclick: signOut }, '다른 계정으로'),
      h('button', { class: 'btn primary', onclick: () => loadCharacters(true) }, '다시 시도'))));
}

// char 를 주면 그 캐릭터가 실제로 입은 차림으로 보여 준다
function previewBox(classId, char) {
  const c = CLASSES[classId];
  return h('div', { class: 'class-preview', 'data-class': classId, 'data-look': char ? char.look || '' : null, 'data-name': char?.name, style: { '--cc': c ? c.color : '#666' } },
    h('span', { class: 'cp-glyph', html: c ? mark('c_' + classId) : '?' }));
}

function showCharacters(chars, selectId) {
  busy = false;
  const saved = load(LAST_CHAR_KEY);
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
          previewBox(c.classId, c),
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
        h('button', { class: 'btn small', onclick: signOut }, '로그아웃')),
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
    class: 'btn danger', onclick: async () => {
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
      h('p', null, h('b', null, c.name), ` (Lv.${c.level} ${CLASSES[c.classId]?.name || ''})를 정말 지울까요? 지운 캐릭터는 되살릴 수 없습니다.`),
      err,
      h('div', { class: 'auth-btnrow' }, h('button', { class: 'btn', onclick: close }, '취소'), del)));
  root.appendChild(wrap);
}

function enter(charId) {
  store(LAST_CHAR_KEY, charId);
  state.charId = charId;
  pendingMsg = null;
  const done = resolveFlow;
  resolveFlow = null;
  unmount();
  done?.({ charId });
}

// ------------------------------------------------------------ 캐릭터 만들기: 직업 고르기 → 생김새와 이름
function showCreate(chars, cls = CLASS_IDS[0]) {
  busy = false;
  const cardsEl = h('div', { class: 'class-row' });
  const infoEl = h('div', { class: 'class-info' });

  const draw = () => {
    cardsEl.replaceChildren(...CLASS_IDS.map((id) => {
      const c = CLASSES[id];
      return h('button', { type: 'button', class: 'class-card' + (id === cls ? ' sel' : ''), style: { '--cc': c.color }, onclick: () => { cls = id; draw(); } },
        previewBox(id), h('b', null, c.name), h('small', null, c.role));
    }));
    const c = CLASSES[cls];
    infoEl.replaceChildren(
      h('p', null, c.desc),
      h('div', { class: 'class-skills' }, c.skills.map((sid) => h('span', null, h('i', { class: 'art', html: skillArt(sid) }), SKILLS[sid].name))));
    root.dispatchEvent(new CustomEvent('auth-previews'));
  };

  setStage(h('div', { class: 'auth-wide' },
    h('div', { class: 'auth-head' }, titleBlock(true), h('h2', null, '직업 고르기'),
      chars.length ? h('button', { type: 'button', class: 'btn small', onclick: () => showCharacters(chars) }, '뒤로')
        : h('button', { type: 'button', class: 'btn small', onclick: signOut }, '로그아웃')),
    cardsEl, infoEl,
    h('div', { class: 'auth-foot' }, h('span', { class: 'auth-foot-info' }, '다음에서 얼굴과 머리, 몸을 고릅니다'),
      h('button', { type: 'button', class: 'btn primary big', onclick: () => showFace(chars, cls) }, '다음'))));
  draw();
}

function showFace(chars, cls) {
  const seed = strHash(cls), wear = (body, back) => (code, bare) => `1.${bare ? BARE : ''}.${bare ? BARE : ''}.${body}.${back}...` + code;
  setStage(h('div', { class: 'auth-wide' }));
  openFaceRoom({
    classId: cls, seed, code: encodeFace(firstFace(cls)), draft: 'new.' + cls, title: `${CLASSES[cls].name} 꾸미기`, done: '이름 짓기',
    look: (code, bare) => lookString({ weapon: { id: null } }, bare ? { sel: { head: BARE, face: BARE } } : null, code),
    clothes: [['첫 옷', (code, bare) => lookString({ weapon: { id: null } }, bare ? { sel: { head: BARE, face: BARE } } : null, code)], ['넷째 단계', wear(4, 4)], ['일곱째 단계', wear(7, 7)], ['열째 단계', wear(10, 10)]],
    back: () => showCreate(chars, cls), ok: (code, room) => nameIt(room, cls, code),
  });
}
// 이름 짓기: 자판이 올라와도 가리지 않게 위쪽에 띄운다
function nameIt(room, cls, code) {
  const name = h('input', { type: 'text', placeholder: '한글·영문·숫자 2~10자', maxlength: 10, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': '이름' }), err = h('p', { class: 'auth-err' });
  const create = h('button', { type: 'submit', class: 'btn primary' }, '만들기'), box = h('div', { class: 'fr-name' });
  const submit = async (e) => {
    e?.preventDefault(); if (busy) return;
    const n = name.value.trim();
    if (!NAME_RE.test(n)) { err.textContent = '이름은 한글·영문·숫자 2~10자로 지어 주세요. (띄어쓰기 없이)'; return; }
    busy = true; create.disabled = true; err.textContent = ''; create.textContent = '만드는 중…';
    const res = await api.createCharacter(n, cls, code);
    busy = false; create.disabled = false; create.textContent = '만들기';
    if (!res.ok) { err.textContent = res.error || '캐릭터를 만들지 못했습니다.'; return; }
    room.finish(); loadCharacters(false, res.character?.id);
  };
  box.append(h('form', { onsubmit: submit }, h('h3', null, `${CLASSES[cls].name}의 이름`), name, err, h('div', { class: 'fr-two' }, h('button', { type: 'button', class: 'btn', onclick: () => box.remove() }, '더 꾸미기'), create)));
  room.el.appendChild(box); name.focus();
}
