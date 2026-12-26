// 겉모습: 부위마다 무엇을 보여 줄지 고르고(옷장), 그 결과를 짧은 글자로 주고받는다. 능력치와는 상관이 없다.
//   고름(sel[부위]): 없음 = 지금 찬 장비의 모습 | '-' = 직업의 기본 차림 | 'x' = 아무것도 걸치지 않음(머리·얼굴) | 옷장에 있는 물건 id
//   빛깔(dye): 부위에 들인 물(dye.js)
//   옷장(own): 한 번이라도 찬 장비와 꾸미기 장비의 id
//   모습(look): 부위별 부호를 '.' 으로 이은 글. 부호: 장비 단계 '1'~'10'(전설 등급을 찼으면 뒤에 's': 빛이 난다) | 전설 보물의 이름(relics.js) | 꾸미기 장비의 look | 'x' | ''(기본 차림). 그 뒤에 생김새 부호와 물들인 빛깔(dye.js)이 붙는다
import { ITEMS } from './items.js';
import { EQUIP_SLOTS } from './constants.js';
import { RELICS, relicId } from './relics.js';
import { cleanFace } from './face.js';
import { cleanDye } from './dye.js';

export const LOOK_SLOTS = ['weapon', 'head', 'face', 'body', 'back', 'feet', 'acc'];
export const LOOK_SLOT_NAMES = { weapon: '무기', head: '머리', face: '얼굴', body: '옷', back: '등', feet: '신', acc: '노리개' };
export const BASE = '-', BARE = 'x';
const BARE_SLOTS = ['head', 'face'];
const item = (id) => (typeof id === 'string' && Object.hasOwn(ITEMS, id) ? ITEMS[id] : null);

export const isGearSlot = (slot) => EQUIP_SLOTS.includes(slot);
// 그 직업이 겉모습으로 쓸 수 있는 물건인가
export function dressable(id, classId) {
  const d = item(id);
  return !!d && (d.type === 'equip' || d.type === 'costume') && (!d.cls || d.cls === classId);
}

export const newDress = () => ({ sel: {}, own: [], dye: '' });

// 전설 보물은 키워도 모습이 같으므로 처음 단계의 id 하나로 적는다
const baseOf = (id) => { const d = item(id); return d?.relic ? relicId(d.relic, d.kind) : id; };
// 옷장에 넣는다. 새로 들어갔으면 true
export function collect(dress, id, classId) {
  id = baseOf(id);
  if (!dressable(id, classId) || dress.own.includes(id)) return false;
  dress.own.push(id);
  return true;
}

// 그 부위에 고를 수 있는 값인가
export function canSelect(dress, slot, v) {
  if (!LOOK_SLOTS.includes(slot)) return false;
  if (v === '') return true;
  if (v === BASE) return slot !== 'weapon';
  if (v === BARE) return BARE_SLOTS.includes(slot);
  return item(v)?.slot === slot && dress.own.includes(baseOf(v));
}
export const canBare = (slot) => BARE_SLOTS.includes(slot);

// 저장된 옷장을 안전한 형태로. 지금 찬 장비는 옷장에 넣어 준다(옷장이 생기기 전의 캐릭터)
export function sanitizeDress(raw, eq, classId) {
  const out = newDress();
  if (Array.isArray(raw?.own)) for (const id of raw.own) collect(out, id, classId);
  for (const s of EQUIP_SLOTS) if (eq?.[s]) collect(out, eq[s].id, classId);
  for (const s of LOOK_SLOTS) { const v = raw?.sel?.[s]; if (v && canSelect(out, s, v)) out.sel[s] = v; }
  out.dye = cleanDye(raw?.dye);
  return out;
}

const codeOf = (d, inst) => (d.relic || d.type !== 'equip' ? d.look : d.tier + (inst?.r >= 4 ? 's' : ''));
// face: 생김새 부호(face.js). 고른 적이 있으면 끝에 붙는다
export function lookString(eq, dress, face = '') {
  return LOOK_SLOTS.map((s) => {
    const v = dress?.sel?.[s];
    if (v === BASE) return '';
    if (v === BARE) return BARE;
    const d = item(v), e = item(eq?.[s]?.id);
    return d ? codeOf(d, e?.id === d.id ? eq[s] : null) : e ? codeOf(e, eq[s]) : '';
  }).join('.') + tailOf([face, dress?.dye, GLOW.has(eq?.weapon?.e) ? eq.weapon.e : '']);
}
// 뒤쪽 칸은 비어 있으면 적지 않는다(생김새 . 물들임 . 무기 강화의 빛)
const tailOf = (a) => { while (a.length && !a[a.length - 1]) a.pop(); return a.map((v) => '.' + (v || '')).join(''); };
const GLOW = new Set([7, 8, 9, 10, 11, 12, 13, 14, 15]);
// 모르는 부호는 기본 차림으로 본다
export function parseLook(str) {
  const a = String(str || '').split('.'), out = {};
  LOOK_SLOTS.forEach((s, i) => {
    const v = a[i] || '';
    out[s] = (v === BARE && BARE_SLOTS.includes(s)) || (isGearSlot(s) && (/^(10|[1-9])s?$/.test(v) || (Object.hasOwn(RELICS, v) && RELICS[v].slot === s))) || Object.hasOwn(ITEMS, `c_${s}_${v}`) ? v : '';
  });
  out.fc = cleanFace(a[LOOK_SLOTS.length]); out.dye = cleanDye(a[LOOK_SLOTS.length + 1]); out.glow = GLOW.has(+a[LOOK_SLOTS.length + 2]) ? +a[LOOK_SLOTS.length + 2] : 0;
  return out;
}
