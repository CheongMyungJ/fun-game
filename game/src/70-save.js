/* 해무리뎐 · 저장: 이 기기(브라우저)와 계정(클로드 아티팩트 저장소) 두 곳에 남긴다 */

const SAVE_KEY = 'haemuri-save-1';
let cloudDoc = null, cloudBusy = false, lastCloud = 0, cloudState = 'local';
function cloudNote() {
  return cloudState === 'ok' ? '이 기기와 계정에 함께 저장된다. 다른 기기에서도 이어 할 수 있다'
    : cloudState === 'ready' ? '이 기기에 저장되고, 곧 계정에도 저장된다'
      : '지금은 이 기기에만 저장된다. 내보내기로 따로 간수할 수 있다';
}
function snapshot() {
  const eq = {};
  SLOTS.forEach((s) => { eq[s] = inv.eq[s] ? inv.eq[s].id : 0; });
  return {
    v: 1, at: Date.now(),
    p: { lv: p.lv, exp: p.exp, hp: Math.max(1, Math.round(p.hp)), mp: Math.round(p.mp), gold: p.gold, cls: p.cls, slots: p.slots, mask: p.mask, potion: p.potion, map: p.map, x: p.x, y: p.y, dir: p.dir, home: p.home },
    gear: inv.gear.map((g) => [g.id, g.base, g.plus, g.af]), eq: eq, mats: inv.mats, use: inv.use, masks: inv.masks, seen: inv.seen, pin: inv.pin,
    flags: flags, qa: Q.active, qd: Q.done, qb: Q.bounty || null, best: best, opened: opened, elite: eliteDown, stats: stats, settings: settings, clock: clock, day: dayNo, gid: gearId, deep: deep, farm: inv.farm, pals: inv.pals, pal: inv.pal, branch: inv.branch
  };
}
function wipe(o) { for (const k in o) delete o[k]; }
function resetState() {
  [flags, best, opened, eliteDown, Q.active, Q.done, inv.mats, inv.use, inv.seen, p.cds, p.buffs].forEach(wipe);
  flags.layv = LAYV;
  Q.bounty = null; inv.gear.length = 0; inv.masks.length = 0; inv.pin = null; inv.use.herb = 3;
  SLOTS.forEach((s) => { inv.eq[s] = null; });
  stats.play = 0; stats.kills = 0; stats.deaths = 0; stats.fish = 0; stats.deep = 0; stats.floors = 0; stats.insam = 0; stats.ssiWin = 0; stats.crops = 0; stats.taleHp = 0; settings.autoHerb = true; settings.diff = 1; deep.floor = 0; fishing.on = false; ssi.on = false; yut.on = false;
  for (let i = 0; i < inv.farm.length; i++) inv.farm[i] = null;
  wipe(inv.pals); inv.pal = null; p.poison = 0; wipe(inv.branch);
  Object.assign(p, { lv: 1, exp: 0, gold: 0, cls: null, slots: [null, null, null, null, null, null], mask: null, potion: 'herb', dead: false, combo: 0, parryT: 0, home: 'solme', dir: 'down' });
  clock = 8.2; dayNo = 1; gearId = 0;
  applyTown();
  inv.eq.w = makeGear('club0', false); inv.eq.c = makeGear('c0', false);
  inv.gear.push(inv.eq.w, inv.eq.c); inv.seen.club0 = 1; inv.seen.c0 = 1;
  refreshLook(); recalc(); p.hp = p.mhp; p.mp = p.mmp;
}
function applySave(s) {
  resetState();
  inv.gear.length = 0; wipe(inv.seen);
  Object.assign(p, { lv: s.p.lv, exp: s.p.exp, gold: s.p.gold, cls: s.p.cls, slots: s.p.slots, mask: s.p.mask, potion: USES[s.p.potion] ? s.p.potion : 'herb', home: s.p.home || 'solme', dir: s.p.dir || 'down' });
  const byId = {};
  (s.gear || []).forEach((g) => { if (!ITEMS[g[1]]) return; const it = { id: g[0], base: g[1], plus: g[2], af: g[3] || [] }; inv.gear.push(it); byId[it.id] = it; });
  SLOTS.forEach((sl) => { inv.eq[sl] = byId[s.eq[sl]] || null; });
  if (!inv.eq.w) { inv.eq.w = makeGear('club0', false); inv.gear.push(inv.eq.w); }
  Object.assign(inv.mats, s.mats); Object.assign(inv.use, s.use); Object.assign(inv.seen, s.seen);
  (s.masks || []).forEach((m) => { if (MASKS[m]) inv.masks.push(m); });
  if (p.mask && !MASKS[p.mask]) p.mask = null;
  inv.pin = s.pin == null ? null : s.pin;
  (s.farm || []).forEach((f, i) => { if (i < inv.farm.length) inv.farm[i] = f && CROPS[f.crop] ? f : null; });
  Object.assign(inv.branch, s.branch || {});
  Object.assign(inv.pals, s.pals || {}); inv.pal = s.pal && PALS[s.pal] && inv.pals[s.pal] ? s.pal : null;
  Object.assign(flags, s.flags); Object.assign(Q.active, s.qa); Object.assign(Q.done, s.qd); Q.bounty = s.qb || null;
  for (const k in Q.active) if (!QUESTS[k]) delete Q.active[k];
  Object.assign(best, s.best); Object.assign(opened, s.opened); Object.assign(eliteDown, s.elite); Object.assign(stats, s.stats); Object.assign(settings, s.settings);
  clock = s.clock || 8; dayNo = s.day || 1; gearId = Math.max(s.gid || 0, gearId, inv.gear.reduce((m, g) => Math.max(m, g.id), 0));
  p.slots = Array.isArray(p.slots) ? p.slots.slice() : [];
  slotsFix();
  refreshLook(); recalc();
  p.hp = clamp(s.p.hp, 1, p.mhp); p.mp = clamp(s.p.mp, 0, p.mmp);
  if (s.deep) { deep.floor = s.deep.floor || 0; deep.seed = s.deep.seed || 1; }
  applyTown();
  if (s.p.map === 'deep' && deep.floor > 0) buildDeep(); else delete MAPDEFS.deep;
  let map = MAPDEFS[s.p.map] ? s.p.map : 'solme', x = s.p.x, y = s.p.y;
  if (MAPDEFS[map].boss) { const pt = MAPDEFS[map].portals[0]; map = pt.to; x = pt.tx; y = pt.ty; }          // 지킴이 방에서 끈 판은 문 앞에서 잇는다
  let news = false;
  if (!(s.flags && s.flags.layv >= LAYV)) {          // 고을 지형이 바뀌었다: 옛 자리 대신 그 고을 마을에서 잇는다
    if (REGIONS.some((r) => map === r.id + '1')) { x = MAPDEFS[map].respawn[0]; y = MAPDEFS[map].respawn[1]; }
    flags.layv = LAYV; news = true;
  }
  loadMap(map, x, y, p.dir);
  if (news) later(700, () => say('달라진 것', ['요괴와 지킴이가 예전보다 오래 버티고 아프게 친다. 바닥이 붉어지면 비키고, 먹을 것은 쉼이 길어졌으니 아껴 쓰자.', '너무 맵거나 싱거우면 차림 → 설정의 맵기에서 고를 수 있다.', '기술칸이 여섯이 되었고, 길마다 새 기술이 다섯씩 생겼다. 누구나 쓰는 재주넘기로 공격을 피할 수 있다.', '넷째 고을부터는 지형과 의뢰가 새로 바뀌었다. 지난 고을의 촌장들에게도 새 일거리가 있다.']));
  if (solid[K(p.x, p.y)]) { const st = MAPDEFS[map].start; place(p, st[0], st[1]); }
}
const LAYV = 2;
function readLocal() { try { const t = localStorage.getItem(SAVE_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function pushCloud(s) {
  if (!cloudDoc || cloudBusy) return;
  cloudBusy = true; lastCloud = Date.now();
  cloudDoc.set({ at: s.at, lv: s.p.lv, json: JSON.stringify(s) }).then(() => { cloudBusy = false; cloudState = 'ok'; }, (e) => {
    cloudBusy = false; cloudState = 'local';
    if (e && (e.code === 'invalid_argument' || e.code === 'revoked' || e.code === 'not_granted')) cloudDoc = null;
  });
}
function saveGame(cloud) {
  if (titleOpen || !CUR || p.dead) return;
  const s = snapshot();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* 이 기기에 못 쓰면 계정 저장에 기댄다 */ }
  if (cloud || Date.now() - lastCloud > 90000) pushCloud(s);
}
function saveSoon() { saveT = 19500; }
function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 지울 것이 없다 */ }
  if (cloudDoc) cloudDoc.delete().catch(() => {});
}
async function initCloud() {
  try {
    if (!window.claude || !window.claude.use) return null;
    const got = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!got[0] || !got[1]) return null;
    const uid = await got[1].id();
    if (!uid) return null;
    cloudDoc = got[0].doc('data/users/' + uid + '/save');
    cloudState = 'ready';
    const snap = await cloudDoc.get();
    if (snap.exists) { cloudState = 'ok'; return JSON.parse(snap.data().json); }
  } catch (e) { cloudState = 'local'; }
  return null;
}
function exportSave() {
  try { return btoa(unescape(encodeURIComponent(JSON.stringify(snapshot())))); } catch (e) { return ''; }
}
function importSave(txt) {
  try {
    const s = JSON.parse(decodeURIComponent(escape(atob(String(txt).trim()))));
    if (!s || s.v !== 1 || !s.p) return false;
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    if (cloudDoc) pushCloud(s);
    setTimeout(() => location.reload(), 900);
    return true;
  } catch (e) { return false; }
}
