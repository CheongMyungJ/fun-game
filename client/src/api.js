// HTTP API (계정, 캐릭터, 순위)
import { state } from './state.js';

const TIMEOUT = 20000;

async function call(method, path, body) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), TIMEOUT);
  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl?.signal });
    const data = await res.json();
    return { status: res.status, ...data };
  } catch {
    // 서버가 새로 뜨는 동안에는 JSON 이 아닌 응답(502 등)이 올 수 있다 → 연결 문제로 본다
    return { ok: false, offline: true, status: res?.status || 0, error: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' };
  } finally { clearTimeout(timer); }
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
