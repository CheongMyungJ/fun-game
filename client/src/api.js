// HTTP API (계정, 캐릭터, 순위)
import { state } from './state.js';
import { wakeServer } from './wake.js';

const TIMEOUT = 60000, SLOW = 3000;

async function call(method, path, body, again = false) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), TIMEOUT);
  // 답이 늦으면 서버가 잠들었는지 두드려 보고, 자고 있으면 '깨우는 중'을 보인다
  let waking = null;
  const slow = path === '/api/status' ? 0 : setTimeout(() => { waking = wakeServer(); }, SLOW);
  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl?.signal });
    const data = await res.json();
    return { status: res.status, ...data };
  } catch {
    clearTimeout(slow);
    if (path !== '/api/status' && !again && await (waking || wakeServer())) {
      // 읽기와 로그인은 되풀이해도 탈이 없다. 나머지는 이미 처리됐을 수 있어 사람에게 맡긴다
      if (method === 'GET' || path === '/api/login') return call(method, path, body, true);
      return { ok: false, offline: true, status: 0, error: '서버가 방금 깨어났습니다. 한 번 더 눌러 주세요.' };
    }
    // 서버가 새로 뜨는 동안에는 JSON 이 아닌 응답(502 등)이 올 수 있다 → 연결 문제로 본다
    return { ok: false, offline: true, status: res?.status || 0, error: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' };
  } finally { clearTimeout(timer); clearTimeout(slow); }
}

export const api = {
  register: (username, password) => call('POST', '/api/register', { username, password, agree: true }),
  login: (username, password) => call('POST', '/api/login', { username, password }),
  recover: (username, code, password) => call('POST', '/api/recover', { username, code, password }),
  logout: () => call('POST', '/api/logout', {}),
  changePassword: (current, next) => call('POST', '/api/password', { current, next }),
  newRecovery: (password) => call('POST', '/api/recovery', { password }),
  deleteAccount: (password) => call('DELETE', '/api/account', { password }),
  characters: () => call('GET', '/api/characters'),
  createCharacter: (name, classId, face) => call('POST', '/api/characters', { name, classId, face, intro: true }),      // 새 캐릭터는 첫 장면부터
  deleteCharacter: (id) => call('DELETE', '/api/characters/' + id),
  ranking: () => call('GET', '/api/ranking'),
  trialRanking: () => call('GET', '/api/trial'),
  status: () => call('GET', '/api/status'),
};
