// 요괴첩: 길들인 요괴를 모으고, 한 마리를 골라 데리고 다니며 키운다. 새 벗을 맞는 창(petNew)도 여기 있다. 규칙은 shared/pets.js
import * as THREE from 'three';
import { PETS, PET_IDS, PET, TAME, PET_ARTS, PET_GIVES, PET_MAX, PET_NAME, HUES, SIZES, GIVES, BOOK, giveKind, kindsOf, petLv, petNext, petGift, petName, petFeed } from '@shared/pets.js';
import { PATTERNS } from '@shared/talisman.js';
import { petDuo, DUO_FX } from '@shared/duo.js';
import { ITEMS } from '@shared/items.js';
import { ZONES, SPAWNS } from '@shared/world.js';
import { dayKey } from '@shared/daily.js';
import { state, serverNow, countItem } from '../state.js';
import { net } from '../net.js';
import { petBeast } from '../models/petbeast.js';
import { whenMonster } from '../models/bank.js';
import { Studio, makeRenderer } from './studio.js';
import { h, bar, fmt } from './dom.js';
import { itemIcon } from './icons.js';
import { mark } from './marks.js';
import { modText } from './p_growth.js';
import { petPic } from './portrait.js';
import './pets.css';

// 손가락으로 돌려 보는 작은 요괴
export class PetView {
  constructor() {
    this.el = h('div', { class: 'dv' }); this.spin = 0; this.last = 0; this.t = 0; this.dead = false; this.model = null; this.key = '';
    try { this.r = makeRenderer(); } catch { this.r = null; return; }
    this.el.appendChild(this.r.domElement); this.studio = new Studio(24); let id = null, x = 0;
    this.el.addEventListener('pointerdown', (e) => { id = e.pointerId; x = e.clientX; this.el.setPointerCapture?.(id); });
    this.el.addEventListener('pointermove', (e) => { if (e.pointerId === id) { this.spin += (e.clientX - x) * 0.012; x = e.clientX; } });
    const up = (e) => { if (e.pointerId === id) id = null; }; this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up);
    this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  show(id, hue = 0) {
    const key = id + hue; if (!this.r || key === this.key) return; this.key = key;
    whenMonster(id).then(() => {
      if (this.dead || this.key !== key) return;
      const m = petBeast(id, { hue }); if (this.model) { this.studio.scene.remove(this.model.group); this.model.dispose?.(); }
      this.model = m; this.studio.scene.add(m.group); m.setMove?.(0); for (let i = 0; i < 8; i++) m.update(1 / 24);
      const box = new THREE.Box3(), v = new THREE.Vector3(); m.group.updateMatrixWorld(true); m.group.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 11) box.expandByPoint(o.localToWorld(o.getVertexPosition(i, v))); }); if (box.isEmpty()) box.setFromObject(m.group);
      this.low = Math.min(0, box.min.y); this.high = box.max.y; this.wide = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 2;
    });
  }
  cheer() { this.model?.play?.('strike', 0.4, { attack: 0 }); }
  frame(now) {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); if (now - this.last < 28 || !this.model || !this.el.isConnected) return;
    const dt = Math.min(0.06, (now - this.last) / 1000), w = this.el.clientWidth, hh = this.el.clientHeight; this.last = now; if (w < 8 || hh < 8) return; this.t += dt;
    if (this.w !== w || this.hh !== hh) { this.w = w; this.hh = hh; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, hh, false); }
    const m = this.model, a = w / hh, H = this.high - this.low; m.update(dt); m.group.rotation.y = -0.45 + this.spin + Math.sin(this.t * 0.5) * 0.12;
    this.studio.aim((this.low + this.high) / 2 - H * 0.03, Math.max(H * 1.5, this.wide * 1.05 / a), a, 0.12); this.studio.render(this.r);
  }
  destroy() { if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.model?.dispose?.(); this.model = null; if (this.r) { this.r.dispose(); this.r.forceContextLoss?.(); this.r = null; } this.el.remove(); }
}

const homeOf = (id) => [...new Set(SPAWNS.filter((s) => s.m === id).map((s) => ZONES.find((z) => Math.hypot(z.x - s.x, z.z - s.z) < z.r)?.name).filter(Boolean))].slice(0, 2);
const hues = (v) => HUES.map((_, i) => i).filter((i) => v & (1 << i));
const likes = (id) => (state.pets.like[id] ? h('b', null, GIVES[PETS[id].like].name) : `“${GIVES[PETS[id].like].hint}”`);
const send = (o) => net.send({ t: 'pet', ...o });

export function petsPanel(ctx, arg) {
  let sel = PETS[arg] ? arg : state.pets.on || PET_IDS.find((id) => state.pets.own[id]) || PET_IDS[0], naming = false, foods = false; const view = new PetView();
  const chase = (id) => { ctx.close(); ctx.game?.nav?.toMon(id); };

  function book() {
    const P = state.pets, n = kindsOf(P), next = BOOK[P.got || 0];
    return h('div', { class: 'pt-book' },
      h('div', { class: 'pt-top' }, h('b', null, `${n} / ${PET_IDS.length}`), next ? (n >= next.n ? h('button', { class: 'btn small primary', onclick: () => send({ a: 'claim' }) }, `${next.n}마리 보상 받기`) : h('small', null, `${next.n}마리를 모으면 엽전 ${fmt(next.gold)}과 선물`)) : h('small', null, '요괴첩을 모두 채웠습니다')),
      h('div', { class: 'pt-grid scroll', 'data-scroll': 'pt' }, PET_IDS.map((id) => {
        const o = P.own[id];
        return h('button', { class: 'pt-cell' + (o ? ' own' : '') + (id === sel ? ' sel' : '') + (P.on === id ? ' out' : ''), 'aria-label': o ? petName(P, id) : '아직 사귀지 못한 요괴', onclick: () => { sel = id; naming = foods = false; ctx.refresh(); } },
          o ? [petPic(id, o.w || 0), h('em', null, petLv(o.xp)), o.v > 1 ? h('span', { class: 'pt-dots' }, hues(o.v).filter(Boolean).map((i) => h('i', { style: { background: HUES[i].color } }))) : null] : h('span', { html: mark('paw') }));
      })));
  }
  function mid(id) {
    const o = state.pets.own[id], lv = o ? petLv(o.xp) : 0; view.show(id, o?.w || 0);
    return h('div', { class: 'pt-mid' + (o ? '' : ' dark') }, view.el,
      o && o.v > 1 ? h('div', { class: 'pt-hues', role: 'group', 'aria-label': '빛깔' }, hues(o.v).map((i) => h('button', { class: (o.w || 0) === i ? 'on' : '', style: { '--c': i ? HUES[i].color : 'linear-gradient(135deg, #8a97ad, #55607a)' }, 'aria-label': HUES[i].name, onclick: () => send({ a: 'hue', id, w: i }) }))) : null,
      lv >= PET.size ? h('div', { class: 'pt-sizes', role: 'group', 'aria-label': '몸집' }, [1, 0, 2].map((z) => h('button', { class: (o.z || 0) === z ? 'on' : '', onclick: () => send({ a: 'size', id, z }) }, SIZES[z].name))) : null);
  }
  function unknown(id) {
    const P = PETS[id], at = homeOf(id), far = P.lv > state.me.lv + 5, can = state.me.lv >= TAME.lv;
    return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'ptd' },
      h('div', { class: 'pt-name' }, h('h3', null, state.me.lv + 5 >= P.lv ? P.name : '? ? ?', h('small', null, `Lv.${P.lv}`))),
      h('p', { class: 'pt-meet' }, h('b', null, at.length ? '사는 곳' : '만나려면'), at.length ? at.join(', ') : '들판에 소란이 벌어졌을 때만 나타납니다.'),
      h('p', { class: 'pt-meet' }, h('b', null, '건네면 좋아할 것'), likes(id)),
      h('p', { class: 'pt-line' }, far ? `레벨 ${P.lv - 5}부터 길들일 수 있습니다.` : `싸워서 체력을 ${TAME.hp * 100}% 아래로 떨어뜨린 뒤 ‘길들이기’를 누르세요. 나보다 4레벨 낮은 요괴는 약하게 하지 않아도 됩니다.`)),
    h('div', { class: 'hz-acts' }, h('button', { class: 'btn primary', disabled: !at.length || far || !can, onclick: () => chase(id) }, '찾아가기')));
  }
  function known(id) {
    const S = state.pets, o = S.own[id], P = PETS[id], lv = petLv(o.xp), next = petNext(o.xp), A = PET_ARTS[P.art], D = petDuo(P.pat), on = S.on === id, left = PET.perDay - (o.day === dayKey(serverNow()) ? o.g || 0 : 0), nm = petName(S, id);
    const input = naming ? h('input', { class: 'txt', maxlength: PET.nameMax, value: o.nm || '', placeholder: P.name, 'aria-label': '이름', autocomplete: 'off' }) : null;
    const save = () => { const n = input.value.trim(); if (n && !PET_NAME.test(n)) { ctx.notice?.(`이름은 한글·영문·숫자 ${PET.nameMax}자까지입니다.`, 'warn'); return; } naming = false; send({ a: 'name', id, n }); ctx.refresh(); };
    const list = foods ? state.inv.filter((s) => s && giveKind(s.id)).map((s) => s.id).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => petFeed(id, b) - petFeed(id, a)) : [];
    return h('div', { class: 'side' }, h('div', { class: 'side-main scroll', 'data-scroll': 'ptd' },
      naming ? h('div', { class: 'pt-name' }, input, h('button', { class: 'btn small primary', onclick: save }, '짓기')) : h('div', { class: 'pt-name' }, h('h3', null, nm, nm !== P.name ? h('small', null, P.name) : null), h('button', { class: 'btn small', onclick: () => { naming = true; ctx.refresh(); } }, '이름 짓기')),
      h('div', { class: 'pt-lv' }, `${lv}단계`, bar(next ? next[0] / next[1] : 1, 'pet', next ? `${fmt(next[0])} / ${fmt(next[1])}` : '다 자랐습니다')),
      foods ? h('div', { class: 'mt-foods' }, h('span', null, left > 0 ? `먹이기 ${left}번 남음` : '오늘은 배가 부릅니다'), list.length ? list.map((f) => h('button', { class: 'mt-food' + (S.like[id] && giveKind(f) === P.like ? ' like' : ''), disabled: left <= 0 || !next, 'aria-label': ITEMS[f].name, title: ITEMS[f].name, onclick: () => { send({ a: 'feed', id, item: f }); view.cheer(); } }, h('i', { html: itemIcon(f) }), h('em', null, countItem(f)))) : h('small', null, '먹일 것이 없습니다. 음식·풀벌레·약초·물고기 따위를 챙겨 오세요.')) : null,
      foods ? h('p', { class: 'pt-meet' }, h('b', null, '좋아하는 것'), likes(id)) : h('p', { class: 'pt-line' }, P.line),
      foods ? null : h('dl', { class: 'pt-does' },
        h('dt', null, '재주'), h('dd', null, h('b', null, A.name), ` · ${A.desc}`),
        h('dt', { class: lv < PET.gift ? 'lock' : '' }, '도움'), h('dd', { class: lv < PET.gift ? 'lock' : '' }, lv < PET.gift ? `${PET.gift}단계부터 ${modText(petGift(id, PET.gift))}` : [h('b', null, modText(petGift(id, lv))), lv < PET_MAX ? ` (다 자라면 ${modText(petGift(id, PET_MAX))})` : '']),
        h('dt', { class: lv < PET.duo ? 'lock' : '' }, '합동기'), h('dd', { class: lv < PET.duo ? 'lock' : '' }, lv < PET.duo ? `${PET.duo}단계부터 ‘${D.name}’` : [h('b', null, D.name), ` · ${DUO_FX[D.fx].name}`]),
        h('dt', null, '기운'), h('dd', null, PATTERNS[P.pat].name),
        PET_GIVES.filter(([n]) => n > lv && n > PET.duo).map(([n, t]) => [h('dt', { class: 'lock' }, `${n}단계`), h('dd', { class: 'lock' }, t)]))),
    h('div', { class: 'hz-acts' }, h('button', { class: 'btn', onclick: () => { foods = !foods; ctx.refresh(); } }, foods ? '돌아가기' : `먹이기 ${left > 0 ? left : ''}`.trim()), h('button', { class: 'btn' + (on ? '' : ' primary'), onclick: () => send({ a: 'on', id: on ? '' : id }) }, on ? '쉬게 하기' : '데리고 다니기')));
  }
  return { title: '요괴첩', render: () => h('div', { class: 'pt' }, book(), mid(sel), state.pets.own[sel] ? known(sel) : unknown(sel)), destroy() { view.destroy(); } };
}

// 새 벗을 맞는 창. arg: { id, v 빛깔, fresh 처음 사귄 종류 }
export function petNewPanel(ctx, arg) {
  const P = PETS[arg?.id]; if (!P) return null; const view = new PetView(); view.show(arg.id, arg.v || 0);
  return {
    title: arg.fresh ? '새 벗이 생겼습니다' : '새 빛깔입니다', small: true,
    render() {
      const o = state.pets.own[arg.id], input = h('input', { class: 'txt', maxlength: PET.nameMax, value: o?.nm || '', placeholder: `이름 지어 주기 (${PET.nameMax}자)`, 'aria-label': '이름', autocomplete: 'off' });
      const go = () => { const n = input.value.trim(); if (n !== (o?.nm || '')) { if (n && !PET_NAME.test(n)) { ctx.notice?.(`이름은 한글·영문·숫자 ${PET.nameMax}자까지입니다.`, 'warn'); return; } send({ a: 'name', id: arg.id, n }); } if (state.pets.on !== arg.id) send({ a: 'on', id: arg.id }); ctx.close(); };
      return h('div', { class: 'pt-new' }, h('div', { class: 'pt-mid' }, view.el),
        h('h3', null, arg.v ? h('span', { style: { color: HUES[arg.v].color } }, HUES[arg.v].name + ' ') : null, P.name, h('small', null, `요괴첩 ${kindsOf(state.pets)} / ${PET_IDS.length}`)), h('p', { class: 'pt-line' }, P.line),
        h('div', { class: 'pt-name' }, input, h('button', { class: 'btn primary', onclick: go }, '함께 가기')));
    },
    destroy() { view.destroy(); },
  };
}
