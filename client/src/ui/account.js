// 계정 관리 창: 비밀번호 바꾸기, 복구 코드, 탈퇴, 약관 보기
import { state, setToken, store } from '../state.js';
import { api } from '../api.js';
import { h } from './dom.js';

// 입력 칸이 있는 창. fields: [[이름, 안내글, 종류]], run(values) 는 오류 문장이나 null 을 돌려준다
function formDialog({ title, text, fields, ok, danger, run }) {
  const err = h('p', { class: 'id-warn' });
  const inputs = fields.map(([, ph, auto]) => h('input', { type: 'password', class: 'txt', placeholder: ph, maxlength: 64, autocomplete: auto || 'current-password' }));
  const btn = h('button', { class: 'btn ' + (danger ? 'primary' : 'gold'), type: 'submit' }, ok);
  let busy = false;
  const close = () => { if (!busy) wrap.remove(); };
  const wrap = h('div', { class: 'dlg-wrap', onclick: (e) => { if (e.target === wrap) close(); } },
    h('form', {
      class: 'dlg', onsubmit: async (e) => {
        e.preventDefault();
        if (busy) return;
        busy = true; btn.disabled = true; err.textContent = '';
        const msg = await run(Object.fromEntries(fields.map(([k], i) => [k, inputs[i].value])));
        busy = false; btn.disabled = false;
        if (msg) err.textContent = msg; else wrap.remove();
      },
    }, h('h3', null, title), text ? h('p', null, text) : null, inputs, err,
    h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', type: 'button', onclick: close }, '취소'), btn)));
  document.body.appendChild(wrap);
}

export function showRecovery(code, { title = '복구 코드', onDone } = {}) {
  const copied = h('small', { class: 'id-good' });
  const wrap = h('div', { class: 'dlg-wrap top' }, h('div', { class: 'dlg' },
    h('h3', null, title),
    h('p', null, '비밀번호를 잊었을 때 계정을 되찾는 유일한 방법입니다. 지금 한 번만 보여 드리니 적어 두거나 화면을 찍어 두세요.'),
    h('b', { class: 'rec-code' }, code), copied,
    h('div', { class: 'dlg-btns' },
      h('button', { class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(code); copied.textContent = '복사했습니다. 메모장 같은 곳에 붙여 넣어 두세요.'; } catch { copied.textContent = '복사하지 못했습니다. 직접 적어 두세요.'; } } }, '복사'),
      h('button', { class: 'btn gold', onclick: () => { wrap.remove(); onDone?.(); } }, '적어 두었습니다'))));
  document.body.appendChild(wrap);
}

export function changePassword(notice) {
  formDialog({
    title: '비밀번호 바꾸기', text: '바꾸면 다른 기기에서는 모두 로그아웃됩니다.', ok: '바꾸기',
    fields: [['cur', '지금 비밀번호'], ['next', '새 비밀번호 (8자 이상)', 'new-password'], ['again', '새 비밀번호 확인', 'new-password']],
    async run({ cur, next, again }) {
      if (next.length < 8) return '새 비밀번호는 8자 이상으로 적어 주세요.';
      if (next !== again) return '새 비밀번호 확인이 서로 다릅니다.';
      const r = await api.changePassword(cur, next);
      if (!r.ok) return r.error;
      setToken(r.token);
      notice('비밀번호를 바꿨습니다.', 'good');
      return null;
    },
  });
}
export function reissueRecovery() {
  formDialog({
    title: '복구 코드 다시 받기', text: '새 코드를 받으면 예전 코드는 쓸 수 없습니다.', ok: '새로 받기', fields: [['pw', '비밀번호']],
    async run({ pw }) {
      const r = await api.newRecovery(pw);
      if (!r.ok) return r.error;
      showRecovery(r.recovery, { title: '새 복구 코드' });
      return null;
    },
  });
}
export function deleteAccount(onDone) {
  formDialog({
    title: '회원 탈퇴', text: '이 계정의 모든 캐릭터와 물건, 기록이 바로 지워지며 되살릴 수 없습니다.', ok: '탈퇴', danger: true, fields: [['pw', '비밀번호']],
    async run({ pw }) {
      // 서버가 탈퇴와 동시에 연결을 끊으므로, 그 전에 로그인 정보를 비워 둔다
      const token = state.token, job = api.deleteAccount(pw);
      setToken(null);
      const r = await job;
      if (!r.ok) { setToken(token); return r.error; }
      store('tigerhill.lastUser', '');
      onDone?.();
      return null;
    },
  });
}
export const legalLinks = () => h('div', { class: 'legal' },
  h('a', { href: './terms.html', target: '_blank', rel: 'noopener' }, '이용약관'),
  h('a', { href: './privacy.html', target: '_blank', rel: 'noopener' }, '개인정보 처리방침'));
