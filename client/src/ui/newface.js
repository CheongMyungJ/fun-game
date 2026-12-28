// 인물 그림이 새로워진 뒤 처음 들어온 사람에게 지금 모습을 보여 주고, 거울 앞에서 다시 빚을지 한 번 묻는다.
import { h } from './dom.js';
import { facePic } from './portrait.js';
import { openFaceRoom, startCode } from './facedit.js';
import { isPanelOpen } from './panels.js';
import { state, events } from '../state.js';
import { net } from '../net.js';
import { FACE_ERA } from '@shared/face.js';
import { lookString, BARE } from '@shared/looks.js';
import { strHash } from '../models/util.js';
import { toonReady } from '../models/toondata.js';

export function watchNewFace(game) {
  const timer = setInterval(() => {
    const me = game.ents?.me; if (!me || !state.me?.name) return;
    if (!(state.fv < FACE_ERA)) return clearInterval(timer);
    if (!toonReady() || state.me.lv < 3 || isPanelOpen() || state.run || state.room || state.duel || state.me.dead || (game.foughtAt && game.ents.clock - game.foughtAt < 8) || document.querySelector('.dlg-wrap, .fr, .ds-card')) return;
    clearInterval(timer); offer();
  }, 4000);
}

function offer() {
  const cls = state.me.classId, seed = strHash(state.me.name), code = startCode(cls, seed, state.face), look = (c, bare) => lookString(state.eq, bare ? { sel: { ...state.dress.sel, head: BARE, face: BARE } } : state.dress, c);
  const send = (c) => { net.send({ t: 'face', npc: '', face: c }); state.fv = FACE_ERA; }, mirror = () => {
    wrap.remove(); let r = null, sent = ''; const off = events.on('dress', () => { if (sent && state.face === sent) { r?.finish(); off(); } });
    r = openFaceRoom({ classId: cls, seed, code, draft: 'me.' + state.me.name, title: '거울 앞에서', note: '여기서 바꾸는 것은 한 번입니다. 다음부터는 마을의 침선장을 찾아가세요.', look, ok: (c, room) => { if (c === state.face) { send(c); return room.finish(); } sent = c; send(c); room.okB.disabled = true; setTimeout(() => { room.okB.disabled = false; }, 3000); }, back: () => off() });
  };
  const wrap = h('div', { class: 'dlg-wrap' }, h('div', { class: 'dlg nf' }, h('h3', null, '새로워진 인물 그림'), h('p', null, '사람들의 얼굴과 머리카락, 옷을 모두 새로 그렸습니다. 예전에 빚은 얼굴은 새 그림의 첫 얼굴로 바뀌었어요. 레벨과 장비는 그대로입니다.'), h('div', { class: 'nf-two' }, h('figure', null, facePic(cls, look(code, true), seed), h('figcaption', null, state.me.name))),
    h('div', { class: 'dlg-btns' }, h('button', { class: 'btn', onclick: () => { send(code); wrap.remove(); } }, '이대로 좋아요'), h('button', { class: 'btn primary', onclick: mirror }, '거울 앞에서 빚기'))));
  document.body.appendChild(wrap);
}
