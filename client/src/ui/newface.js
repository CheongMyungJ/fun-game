// 예전 얼굴 결로 지내던 사람에게 새 얼굴 결을 한 번 보여 주고, 바꿀지 그대로 둘지 묻는다.
import { h } from './dom.js';
import { facePic } from './portrait.js';
import { openFaceRoom } from './facedit.js';
import { isPanelOpen } from './panels.js';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { parseFace, encodeFace, refine } from '@shared/face.js';
import { lookString, BARE } from '@shared/looks.js';
import { strHash } from '../models/util.js';
import { headReady } from '../models/realhead.js';

const KEY = () => 'tj.newface.' + state.me.name;
const seen = () => { try { return localStorage.getItem(KEY()); } catch { return '1'; } }, done = () => { try { localStorage.setItem(KEY(), '1'); } catch { /* 저장이 막힌 창 */ } };

export function watchNewFace(game) {
  const timer = setInterval(() => {
    const me = game.ents?.me; if (!me || !state.me?.name) return;
    const f = parseFace(state.face); if (f?.real || seen()) return clearInterval(timer);
    if (!f || !headReady() || state.me.lv < 3 || isPanelOpen() || state.run || state.room || state.duel || state.me.dead || (game.foughtAt && game.ents.clock - game.foughtAt < 8) || document.querySelector('.dlg-wrap, .fr, .ds-card')) return;
    clearInterval(timer); offer(f);
  }, 4000);
}

function offer(f) {
  const seed = strHash(state.me.name), code = encodeFace({ ...refine(f), real: 1 }), look = (c, bare) => lookString(state.eq, bare ? { sel: { ...state.dress.sel, head: BARE, face: BARE } } : state.dress, c), cls = state.me.classId;
  const send = (c) => net.send({ t: 'face', npc: '', face: c }), close = () => { done(); wrap.remove(); };
  const pic = (c, t) => h('figure', null, facePic(cls, look(c, true), seed), h('figcaption', null, t));
  const mirror = () => {
    close(); let r = null, sent = ''; const off = events.on('dress', () => { if (sent && state.face === sent) { r?.finish(); off(); } });
    r = openFaceRoom({ classId: cls, seed, code, draft: 'me.' + state.me.name, title: '거울 앞에서', note: '여기서 바꾸는 것은 한 번입니다. 다음부터는 마을의 침선장을 찾아가세요.', look, ok: (c, room) => { sent = c; send(c); room.okB.disabled = true; setTimeout(() => { room.okB.disabled = false; }, 3000); }, back: () => off() });
  };
  const wrap = h('div', { class: 'dlg-wrap' }, h('div', { class: 'dlg nf' }, h('h3', null, '새로운 얼굴 결'), h('p', null, '눈꺼풀과 콧방울, 입술까지 하나하나 빚을 수 있는 얼굴이 생겼습니다. 마을 사람들도 이 결로 바뀌었어요.'), h('div', { class: 'nf-two' }, pic(state.face, '지금'), pic(code, '새 결')),
    h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', onclick: close }, '그대로 두기'), h('button', { class: 'btn', onclick: () => { send(code); close(); } }, '새 결로 바꾸기'), h('button', { class: 'btn primary', onclick: mirror }, '거울 앞에서 빚기'))));
  document.body.appendChild(wrap);
}
