// HTTP API (계정, 캐릭터)
import { state } from './state.js';

async function call(method, path, body) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    return { ok: false, error: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    return await res.json();
  } catch {
    return { ok: false, error: `서버 오류가 발생했습니다. (${res.status})` };
  }
}

export const api = {
  register: (username, password) => call('POST', '/api/register', { username, password }),
  login: (username, password) => call('POST', '/api/login', { username, password }),
  characters: () => call('GET', '/api/characters'),
  createCharacter: (name, classId) => call('POST', '/api/characters', { name, classId }),
  deleteCharacter: (id) => call('DELETE', '/api/characters/' + id),
};
