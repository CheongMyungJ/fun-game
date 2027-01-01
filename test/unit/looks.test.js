// 겉모습과 꾸미기 장비: 고르는 규칙, 얻는 길, 그림과 모델이 빠짐없이 있는가
import { PRIZES } from '../../shared/eosa.js';
import { GOODS_V } from '../../shared/gvil.js';
import { GOGAE_FIRST } from '../../shared/gogae.js';
import { GWI_FIRST } from '../../shared/gwimun.js';
import { SHOP as BIMU_SHOP } from '../../shared/bimu.js';
import { CLUB, NM_GIFTS } from '../../shared/nightmarket.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { FRIEND } from '../../shared/orders.js';
import { FOLD_GIFTS } from '../../shared/folding.js';
import { RELICS, relicId } from '../../shared/relics.js';
import { ITEMS, COSTUMES, SHOPS, RECIPES, CHEST_COSTUMES } from '../../shared/items.js';
import { MONSTERS } from '../../shared/monsters.js';
import { DEEDS } from '../../shared/deeds.js';
import { NPCS } from '../../shared/world.js';
import { QUESTS } from '../../shared/quests.js';
import { CLASSES } from '../../shared/classes.js';
import { savedLook } from '../../server/game/player.js';
import { LOOK_SLOTS, newDress, collect, canSelect, sanitizeDress, lookString, parseLook } from '../../shared/looks.js';
import { GEAR_ICON, COSTUME_ICON } from '../../client/src/ui/gearicons.js';
import { FESTS, FEST_IDS } from '../../shared/festival.js';

const shared = new URL('../../shared/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => n(s.startsWith('@shared/') ? '${shared}' + s.slice(8) : s, c);`));
// 얼굴 그림판은 브라우저의 캔버스를 쓴다. 모양(정점)만 살피므로 빈 캔버스로 대신한다
await (await import('../figure.js')).loadFigure();
const { createCharacter } = await import('../../client/src/models/character.js');
const { buildWeapon } = await import('../../client/src/models/weapons.js');
const { itemIcon } = await import('../../client/src/ui/icons.js');

const KIND = { swordsman: 'sword', archer: 'bow', mage: 'staff', assassin: 'dagger', mudang: 'bell' };
const shapeOnly = (svg) => svg.replace(/#[0-9a-f]{3,8}\b/gi, '').replace(/rgba?\([^)]*\)/g, '').replace(/id="[^"]*"|url\([^)]*\)/g, '');

test('옷장: 가진 것만, 맞는 부위와 직업만 고를 수 있다', () => {
  const d = newDress();
  assert.ok(collect(d, 'c_head_gat', 'mage') && !collect(d, 'c_head_gat', 'mage'), '같은 옷은 한 번만');
  assert.ok(!collect(d, 'c_weapon_plum', 'mage'), '다른 직업의 무기');
  assert.ok(!collect(d, 'pot_hp1', 'mage') && !collect(d, '__proto__', 'mage'));
  assert.ok(canSelect(d, 'head', 'c_head_gat') && !canSelect(d, 'body', 'c_head_gat') && !canSelect(d, 'head', 'c_head_crown'));
  assert.ok(canSelect(d, 'head', 'x') && canSelect(d, 'face', 'x') && !canSelect(d, 'body', 'x') && !canSelect(d, 'back', 'x'), '벗기는 머리와 얼굴만');
  assert.ok(!canSelect(d, 'weapon', '-') && canSelect(d, 'weapon', '') && !canSelect(d, 'constructor', ''));
});

test('옷장: 망가진 저장 자료를 걸러 낸다', () => {
  const eq = { weapon: { id: 'w_staff_4' }, head: null };
  const d = sanitizeDress({ sel: { head: 'c_head_gat', face: 'c_face_fox', back: 5, weapon: 'c_weapon_plum', body: 'x', evil: '1' }, own: ['c_head_gat', 'c_head_gat', 'c_weapon_plum', null, {}, 'toString'] }, eq, 'mage');
  assert.deepEqual(d, { sel: { head: 'c_head_gat' }, own: ['c_head_gat', 'w_staff_4'], dye: '' });
  for (const bad of [null, undefined, 3, 'a', [], { own: 'x', sel: 7 }]) assert.deepEqual(sanitizeDress(bad, {}, 'mage'), newDress());
});

test('모습 글: 장비를 따르고, 고른 것이 앞서며, 되읽을 수 있다', () => {
  const eq = { weapon: { id: 'w_bow_3' }, head: { id: 'a_head_5' }, body: { id: 'a_body_2' }, feet: null, acc: { id: 'a_acc_6' } }, d = newDress();
  assert.equal(lookString(eq, d), '3.5..2...6');
  d.sel = { head: 'x', body: '-', back: 'c_back_wings', weapon: 'w_bow_6' };
  assert.equal(lookString(eq, d), '6.x...wings..6');
  assert.deepEqual(parseLook('6.x...wings..6'), { weapon: '6', head: 'x', face: '', body: '', back: 'wings', feet: '', acc: '6', fc: '', dye: '', glow: 0 });
  assert.deepEqual(parseLook('11.gat.<b>.0.3.x.constructor'), { weapon: '', head: 'gat', face: '', body: '', back: '', feet: '', acc: '', fc: '', dye: '', glow: 0 }, '모르는 부호는 기본 차림');
  assert.deepEqual(parseLook(null), parseLook(''));
  // 강화 +7 부터 무기의 빛이 겉모습에 실린다
  assert.equal(parseLook(lookString({ weapon: { id: 'w_bow_3', e: 12 } }, newDress())).glow, 12); assert.equal(parseLook(lookString({ weapon: { id: 'w_bow_3', e: 6 } }, newDress())).glow, 0);
});

test('꾸미기 장비: 모두 적힌 곳에서 얻을 수 있고 능력치가 없다', () => {
  const made = new Set(RECIPES.filter((r) => r.station === 'sew').map((r) => r.out.id)), dropBy = {}, deedBy = {};
  for (const m of Object.values(MONSTERS)) for (const x of m.drops || []) dropBy[x.id] = m.name;
  for (const d of DEEDS) for (const [id] of d.reward?.items || []) deedBy[id] = d.name;
  const towns = Object.fromEntries(NPCS.filter((n) => n.look === 'tailor').map((n) => [n.town, n.shop]));
  assert.equal(new Set(Object.values(towns)).size, 4, '마을마다 침선장이 있다');
  for (const id of COSTUMES) {
    const d = ITEMS[id];
    assert.ok(LOOK_SLOTS.includes(d.slot) && !d.atk && !d.def && !d.mhp && !d.crit && d.stack === 1, id);
    const shop = Object.keys(SHOPS).find((k) => SHOPS[k].includes(id));
    if (/침선장$/.test(d.from)) assert.ok(shop && d.buy > d.value, id + ' 상점');
    else if (/맡겨 짓기/.test(d.from)) assert.ok(made.has(id), id + ' 짓기');
    else if (/떨어뜨림/.test(d.from)) assert.ok(dropBy[id]?.includes(d.from.split(/[이가] 가끔/)[0]), `${id}: ${d.from} / ${dropBy[id]}`);
    else if (/업적/.test(d.from)) assert.ok(deedBy[id] && d.from.includes(deedBy[id]), `${id}: ${d.from} / ${deedBy[id]}`);
    else if (/이야기를 끝까지|이야기의 마지막|임무/.test(d.from)) assert.ok(QUESTS.some((q) => !q.rep && (q.reward?.items || []).some(([x]) => x === id)), id + ' 임무');
    else if (/도깨비 장/.test(d.from)) assert.ok(id === CLUB || NM_GIFTS.some((g) => g.id === id), id + ' 밤장');
    else if (/비무패/.test(d.from)) assert.ok(BIMU_SHOP.some((g) => g.id === id), id + ' 비무패');
    else if (/끝없는 고개/.test(d.from)) assert.ok(GOGAE_FIRST.some((g) => g.items.some(([x]) => x === id)), id + ' 끝없는 고개');
    else if (/귀문/.test(d.from)) assert.ok(GWI_FIRST.some((g) => g.items.some(([x]) => x === id)), id + ' 귀문');
    else if (/잔치/.test(d.from)) assert.ok(FEST_IDS.some((f) => d.from.includes(FESTS[f].name) && FESTS[f].goods.some(([k]) => k === id)), id + ' 잔치');
    else if (/병풍 도장/.test(d.from)) assert.ok(FOLD_GIFTS.some((g) => g.id === id), id + ' 병풍');
    else if (/문파 마을 공로/.test(d.from)) assert.ok(GOODS_V.some((g) => g.id === id && g.once), id + ' 문파 마을');
    else if (/암행어사 공적/.test(d.from)) assert.ok(PRIZES.some(([n, x]) => x === id && d.from.endsWith(String(n))), id + ' 암행어사');
    else if (/한식구/.test(d.from)) assert.ok(FRIEND.at(-1).gift.some(([x]) => x === id), id + ' 단골 선물');
    else assert.ok(CHEST_COSTUMES.ids.includes(id), id + ' 궤짝');
  }
  for (const s of LOOK_SLOTS) assert.ok(COSTUMES.filter((id) => ITEMS[id].slot === s).length >= 4, s + ' 부위의 가짓수');
  for (const c of Object.keys(CLASSES)) assert.ok(COSTUMES.some((id) => ITEMS[id].slot === 'weapon' && ITEMS[id].cls === c), c + ' 무기');
});

test('아이콘: 물건마다 그림이 있고, 빛깔을 빼고 보아도 모양이 다르다', () => {
  const seen = new Map();
  for (const id of Object.keys(ITEMS)) {
    if (ITEMS[id].relic && ITEMS[id].tier > RELICS[ITEMS[id].relic].tier) { assert.equal(itemIcon(id), itemIcon(relicId(ITEMS[id].relic, ITEMS[id].kind)), id); continue; }      // 전설 보물은 키워도 같은 모습이다
    const svg = itemIcon(id);
    assert.ok(typeof svg === 'string' && svg.length > 60 && !/undefined|NaN/.test(svg), id);
    const s = shapeOnly(svg);
    assert.ok(!seen.has(s), `${id} 와 ${seen.get(s)} 의 모양이 같다`);
    seen.set(s, id);
  }
  for (const [k, list] of Object.entries(GEAR_ICON)) assert.equal(Object.keys(list).length, 10, k);
  for (const id of COSTUMES) assert.ok(COSTUME_ICON[ITEMS[id].slot]?.[ITEMS[id].look], id);
});

const sig = (g) => { const p = g.attributes.position; let a = 0, b = 0; for (let i = 0; i < p.count; i++) { a += Math.abs(p.getX(i)) * 3 + p.getY(i) + Math.abs(p.getZ(i)) * 7; b += p.getY(i) * p.getY(i); } return `${p.count}:${a.toFixed(3)}:${b.toFixed(3)}`; };
test('무기 모델: 단계와 꾸미기마다 모양이 다르다', () => {
  for (const [cls, kind] of Object.entries(KIND)) {
    const codes = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', ...COSTUMES.filter((id) => ITEMS[id].slot === 'weapon' && ITEMS[id].cls === cls).map((id) => ITEMS[id].look)];
    assert.equal(new Set(codes.map((c) => sig(buildWeapon(kind, c).geometry))).size, codes.length, kind);
  }
});

test('몸 모델: 어떤 장비와 꾸미기를 걸쳐도 온전하고, 부위마다 달라진다', () => {
  for (const classId of Object.keys(CLASSES)) {
    const seen = new Map();
    const looks = [['기본', '1']];      // 낡은 갑옷은 직업의 기본 차림 그대로다
    for (const s of ['head', 'body', 'feet', 'acc']) for (let t = s === 'body' ? 2 : 1; t <= 10; t++) looks.push([s + t, LOOK_SLOTS.map((q) => (q === s ? t : q === 'weapon' ? 1 : '')).join('.')]);
    for (const id of COSTUMES) if (ITEMS[id].slot !== 'weapon') looks.push([id, LOOK_SLOTS.map((q) => (q === ITEMS[id].slot ? ITEMS[id].look : q === 'weapon' ? 1 : '')).join('.')]);
    for (const [name, look] of looks) {
      const m = createCharacter({ classId, look, seed: 3 }), g = m.mesh.geometry, tag = classId + ' ' + name;
      for (const k of ['position', 'normal', 'color', 'skinWeight']) for (const v of g.attributes[k].array) if (!Number.isFinite(v)) assert.fail(`${tag}: ${k} 에 수가 아닌 값`);
      const w = g.attributes.skinWeight, n = m.rig.count, si = g.attributes.skinIndex.array;
      for (let i = 0; i < w.count; i++) if (Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) > 0.02) assert.fail(tag + ': 뼈 무게의 합이 1이 아니다');
      for (const v of si) if (v >= n) assert.fail(tag + ': 없는 뼈');
      const tri = g.index.count / 3;
      assert.ok(tri > 12000 && tri < 90000, `${tag}: 삼각형 ${tri}`);
      const s = sig(g);
      assert.ok(!seen.has(s), `${tag}: ${seen.get(s)} 와 모양이 같다`);
      seen.set(s, name);
      m.dispose();
    }
  }
});

test('멀리 있는 사람: 점은 그대로 두고 삼각형만 줄인 색인 두 벌을 만든다', async () => {
  const { thinLevels } = await import('../../client/src/models/simplify.js'), { STEPS } = await import('../../client/src/models/level.js');
  const m = createCharacter({ classId: 'mudang', look: '6.6..6..6..', seed: 2 }), g = m.mesh.geometry, n = g.attributes.position.count, L = thinLevels(g, STEPS); m.dispose();
  assert.equal(L.length, 2);
  L.forEach((l, i) => { assert.ok(l.index.length / 3 <= STEPS[i].target * 1.35 && l.index.length % 3 === 0 && l.line > 0 && l.line <= l.index.length, `${i}: ${l.index.length / 3}`); assert.ok(l.index.every((v) => v < n)); });
  const box = (ix) => { let a = 9, b = -9; for (const v of ix) { const y = g.attributes.position.getY(v); if (y < a) a = y; if (y > b) b = y; } return [a, b]; }, A = box(g.index.array), B = box(L[1].index); assert.ok(Math.abs(A[0] - B[0]) < 0.06 && Math.abs(A[1] - B[1]) < 0.15, '키가 그대로다');
});

test('캐릭터 고르기: 저장된 자료에서 겉모습을 읽고, 망가진 자료는 기본 차림으로 본다', () => {
  const eq = { weapon: { id: 'w_sword_3', r: 0, e: 0 } }, dress = { sel: { head: 'c_head_gat' }, own: ['c_head_gat'] };
  assert.equal(savedLook(JSON.stringify({ eq, dress }), 'swordsman'), '3.gat.....');
  for (const bad of ['', '{', 'null', '[]', '{"eq":7,"dress":"x"}']) assert.match(savedLook(bad, 'mage'), /^\.*$/);
});
test('전설 보물의 그림 빛깔은 규칙에 적힌 빛깔과 같고, 조각마다 그림이 있다', async () => {
  const { RELIC_COL, RELIC_ICON, RELIC_BIT } = await import('../../client/src/ui/relicicons.js');
  for (const k in RELICS) { assert.deepEqual(RELIC_COL[k], RELICS[k].col, k); assert.ok(RELIC_ICON[k], k); assert.ok(RELIC_BIT[k], k); }
});
