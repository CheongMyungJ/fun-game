// 모델 뷰어(개발용). 모든 절차적 모델을 바닥 위에 늘어놓고 애니메이션을 돌려 본다.
//
// URL 파라미터:
//   show=all|characters|npcs|monsters|props|bugs|structures|house|furniture|beds|decks|trees|nodes   (쉼표로 여러 개)
//   only=id,id        해당 id 만
//   anim=이름          캐릭터/몬스터에 반복 재생할 동작 (몬스터: windup|strike|hit, 또는 attack=번호 와 함께)
//   dur=초            동작 길이(기본 0.7)      freeze=0..1  동작의 해당 지점에서 멈춤(스크린샷용)
//   move=0..1         걷기/달리기 정도          t=초        freeze 없이 고정 시각까지 진행 후 멈춤
//   tier=1..6         무기 단계                 dead=1  stealth=1  flash=1
//   dress=모습|모습…  겉모습(shared/looks.js: 무기.머리.얼굴.몸.등.발.장신구) 여럿이면 직업마다 하나씩 늘어놓는다. cls=직업,직업
//   two=1  둘째 무기를 쥔 자세
//   form=번호  몬스터의 형태·기물의 상태(setForm/setState)
//   cam=거리,요(도),피치(도)   look=x,y,z      labels=0   shadows=0   night=1   turn=도(바라보는 쪽)   alert=1(싸움 자세)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const Q = new URLSearchParams(location.search);
const num = (k, d) => (Q.has(k) ? Number(Q.get(k)) : d);
const SHOW = (Q.get('show') || 'all').split(',');
const ONLY = Q.get('only') ? Q.get('only').split(',') : null;
const want = (sec) => SHOW.includes('all') || SHOW.includes(sec);
const ANIM = Q.get('anim');
const DUR = num('dur', 0.7);
const FREEZE = Q.has('freeze') ? num('freeze', 0.4) : null;
const FIXT = Q.has('t') ? num('t', 0) : null;
const MOVE = num('move', 0);
const TIER = num('tier', 1), TWO = num('two', 0);
const TURN = (num('turn', 0) * Math.PI) / 180;      // 모델이 바라보는 쪽(도). 90 이면 옆모습

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = Q.get('shadows') !== '0';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const night = Q.get('night') === '1';
const sky = night ? 0x1a2238 : 0xcfe3f0;
scene.background = new THREE.Color(sky);
scene.fog = new THREE.Fog(sky, 70, 260);
// 게임(world3d.js)의 한낮/밤 조명과 같은 값
scene.add(new THREE.HemisphereLight(night ? 0x9fb2f0 : 0xe4ecff, night ? 0x3d4468 : 0xa69a92, night ? 1.0 : 1.55));
const sun = new THREE.DirectionalLight(night ? 0x9ab0ff : 0xfff3e0, night ? 0.8 : 1.9);
sun.position.set(30, 50, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ color: 0x7fb85a }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(num('fov', 40), innerWidth / innerHeight, 0.1, 900);
const controls = new OrbitControls(camera, renderer.domElement);

const labelsEl = document.getElementById('labels');
const items = [];     // { obj, label, el, model?, h }
const stats = {};
window.__stats = stats;

function meshStats(root) {
  let tris = 0, draws = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry;
    const n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (o.isInstancedMesh) { tris += n * o.count; draws++; } else { tris += n; draws++; }
  });
  return { tris: Math.round(tris), draws };
}

function addItem(section, id, obj, x, z, h, model) {
  obj.position.set(x, 0, z);
  obj.rotation.set(0, TURN, 0);
  scene.add(obj);
  if (Q.get('axis') === '1') {
    const ar = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 0.03, z), 1.6, 0xff2222, 0.3, 0.2);
    scene.add(ar);
  }
  const st = meshStats(obj);
  stats[section + ':' + id] = st;
  const el = document.createElement('div');
  el.className = 'lb';
  el.innerHTML = `${id}<br><small>${st.tris}△ · ${st.draws}dc</small>`;
  if (Q.get('labels') !== '0') labelsEl.appendChild(el);
  const it = { section, id, obj, el, model, h: h ?? 2, x, z };
  items.push(it);
  return it;
}

let rowZ = 0;
const bounds = new THREE.Box3();
function row(section, list, spacingFn, make) {
  let x = 0;
  const made = [];
  for (const id of list) {
    if (ONLY && !ONLY.includes(id)) continue;
    let r;
    try { r = make(id); } catch (e) { console.error(section, id, e); continue; }
    if (!r) continue;
    const sp = spacingFn(id, r);
    x += sp / 2;
    made.push({ id, r, x, sp });
    x += sp / 2;
  }
  const total = x;
  let depth = 3;
  for (const m of made) {
    const it = addItem(section, m.id, m.r.obj, m.x - total / 2, rowZ, m.r.h, m.r.model);
    it.extra = m.r;
    depth = Math.max(depth, m.r.depth || m.sp);
    bounds.expandByPoint(new THREE.Vector3(m.x - total / 2 - m.sp / 2, 0, rowZ - depth / 2));
    bounds.expandByPoint(new THREE.Vector3(m.x - total / 2 + m.sp / 2, m.r.h || 2, rowZ + depth / 2));
  }
  if (made.length) rowZ -= Q.has('rowd') ? num('rowd', 3) : depth + 2;
}

async function build() {
  const errs = [];
  const imp = async (p) => { try { return await p(); } catch (e) { console.error(e); errs.push(String(e)); return null; } };

  // 사람은 머리와 옷의 바탕 자료가 있어야 지을 수 있다(main.js 와 같은 차례)
  { const T = await imp(() => import('../src/models/toondata.js')), W = await imp(() => import('../src/models/wear.js')); await imp(() => Promise.all([T.loadToon(), W.loadWear(), W.loadWearTex()])); }
  if (want('characters') || want('npcs')) {
    const C = await imp(() => import('../src/models/character.js'));
    if (C && want('characters')) {
      const cls = Q.get('cls')?.split(',') || ['swordsman', 'archer', 'mage', 'assassin', 'mudang'], dress = Q.get('dress')?.split('|');
      for (const list of dress ? cls.map((c) => dress.map((d) => c + '@' + d)) : [cls]) row('characters', list, () => num('sp', 2.4), (key) => {
        const [id, look = null] = key.split('@');
        const m = C.createCharacter({ classId: id, look, weaponTier: TIER, seed: num('seed', 0), two: TWO });
        return { obj: m.group, model: m, h: m.height };
      });
    }
    if (C && want('npcs')) {
      row('npcs', C.NPC_LOOKS, () => num('sp', 2.2), (id) => {
        const m = C.createCharacter({ npcLook: id, seed: id.length });
        return { obj: m.group, model: m, h: m.height };
      });
    }
  }
  if (want('arms')) {      // 무기만 늘어놓는다: kind=bell,bellfan,flag  codes=1,2,…
    const W = await imp(() => import('../src/models/weapons.js')), U = await imp(() => import('../src/models/util.js'));
    for (const kind of (Q.get('kind') || 'bell').split(',')) row('arms', (Q.get('codes') || '1,2,3,4,5,6,7,8,9,10').split(','), () => num('sp', 0.6), (code) => {
      const w = W.buildWeapon(kind, code), g = new THREE.Group(), m = new THREE.Mesh(w.geometry, U.makeToon({ wx: false, rim: 0.55, spec: { k: 0.42, p: 18 } })); U.addOutline(m, U.outlineMaterial()); g.add(m); if (w.glow) g.add(new THREE.Mesh(w.glow, U.glowMaterial()));
      g.rotation.set(-Math.PI / 2, 0, 0); const h = new THREE.Group(), q = new THREE.Group(); q.rotation.y = num('spin', 70) * Math.PI / 180; g.position.y = num('up', 0.4); q.add(g); h.add(q); return { obj: h, model: null, h: 1 };
    });
  }
  if (want('forms')) {      // 둔갑한 몸. air=1 wet=1 under=1 vy=값 flap=1
    const M = await imp(() => import('../src/models/monster.js'));
    if (M) row('forms', ['beom', 'yeo', 'su', 'du'], () => 4.2, (id) => { const m = M.createForm(id); m.air = num('air', 0); m.wet = !!num('wet', 0); m.under = !!num('under', 0); m.vy = num('vy', 0); m.tie(Q.get('tie') || '#d8322c'); if (num('flap', 0)) m.flap?.(); return { obj: m.group, model: m, h: m.height }; });
  }
  if (want('monsters')) {
    const M = await imp(() => import('../src/models/monster.js'));
    const D = await imp(() => import('@shared/monsters.js'));
    if (M && D) {
      row('monsters', D.MONSTER_IDS, (id) => 2.2 + (D.MONSTERS[id].look.scale || 1) * 2.2, (id) => {
        const m = M.createMonster(id);
        if (Q.has('form')) m.setForm?.(num('form', 0), true);
        return { obj: m.group, model: m, h: m.height };
      });
    }
  }
  if (want('jine')) {        // 천 마디 지네의 온몸. arc=휘는 정도  f=마디마다의 모습(예: 0,1,3)  open=1 머리가 떨어진 모습
    const J = await imp(() => import('../src/models/jine.js')), D = await imp(() => import('@shared/monsters.js')), R = await imp(() => import('@shared/jine.js'));
    if (J && D && R) row('jine', ['body'], () => 30, () => {
      const g = new THREE.Group(), arc = num('arc', 1), f = (Q.get('f') || '').split(',').map(Number), ms = [], N = R.JINE.n, at = (s) => { const u = s / 32; return [Math.sin(u * 5.4 * arc) * 5.2 * arc, (s - 14) * -0.82]; };
      for (let i = -1; i < N; i++) { const m = J.createJine(D.MONSTERS[i < 0 ? 'jine' : 'jine_seg'], i < 0 ? 'head' : i === N - 1 ? 'tail' : 'seg'), s = i < 0 ? 0 : R.JINE.first + R.JINE.gap * i, [x, z] = at(s), [a, b] = at(s - 1.2), [c, d] = at(s + 1.2); m.group.position.set(x, 0, z); m.group.rotation.y = Math.atan2(a - c, b - d); m.wave = i + 1; m.setForm(i < 0 ? (num('open', 0) ? 8 : 0) : f[i] || 0, true); if (num('open', 0) && i < 0) m.lim = 1; g.add(m.group); ms.push(m); }
      const h = ms[0]; return { obj: g, model: { group: g, update: (dt) => ms.forEach((m) => m.update(dt)), setMove: (v) => ms.forEach((m) => m.setMove(v)), play: (...a) => h.play(...a), setDead: (v) => ms.forEach((m) => m.setDead(v)) }, h: 2.4 };
    });
  }
  if (want('horses')) {
    // tack=0..3 마구 단계,  only=털빛,  rider=직업 이면 사람을 태운다
    const R = await imp(() => import('../src/models/horse.js'));
    const D = await imp(() => import('@shared/horses.js'));
    const C = Q.has('rider') ? await imp(() => import('../src/models/character.js')) : null;
    if (R && D) row('horses', D.COAT_IDS, () => num('sp', 2.6), (id) => {
      const m = R.createHorse(id, num('tack', 0));
      if (!C) return { obj: m.group, model: m, h: m.height };
      const r = C.createCharacter({ classId: Q.get('rider'), look: Q.get('dress') || null, seed: 3 }), g = new THREE.Group();
      g.add(m.group, r.group);
      const u0 = m.update.bind(m);
      m.update = (dt) => { u0(dt); R.seat(m, r, dt, g); };
      return { obj: g, model: m, h: m.height + 0.6 };
    });
  }
  if (want('bugs')) {
    const P = await imp(() => import('../src/models/bugs.js')), { BUG_IDS } = await import('../../shared/bugs.js');
    if (P) row('bugs', BUG_IDS, () => 1.5, (id) => { const m = P.createBug(id); m.setState(num('form', 0), true); if (Q.get('open')) m.net([], 0); m.setMove = m.play = m.setDead = m.setStealth = m.flash = () => {}; return { obj: m.group, model: m, h: m.height }; });
  }
  if (want('props')) {
    const P = await imp(() => import('../src/models/props.js'));
    if (P) row('props', P.PROP_IDS, (id) => (id === 'gate' ? 12 : id === 'bell' || id === 'furnace' || id === 'post' || id === 'bubble' ? 5.5 : 3.6), (id) => { const m = P.createProp(id); m.setState?.(num('form', 0), true); m.setMove = m.play = m.setDead = m.setStealth = m.flash = () => {}; return { obj: m.group, model: m, h: m.height }; });
  }
  if (want('pots')) {
    const F = await imp(() => import('../src/models/furniture.js')), Y = await imp(() => import('@shared/clay.js'));
    if (F && Y) { const G = Y.GLAZE_IDS, M = Y.PAT_IDS; row('pots', Y.POT_IDS.map((k, i) => 'pot:' + JSON.stringify({ k, p: Y.POTS[k].prof.map((v) => Math.round(v * 100)), g: G[(i * 5 + 1) % 6], m: M[(i + 1) % 8], q: 3 })), () => 1.1, (k) => { const o = F.createFurniture(k); return { obj: o, h: 1 }; }); }
  }
  if (want('structures')) {
    const S = await imp(() => import('../src/models/structures.js'));
    const W = await imp(() => import('@shared/world.js'));
    await imp(() => import('../src/models/inn.js'));             // 고을마다 다른 집까지 보태진다
    if (S && W) {
      // only=종류:변형 으로 변형도 본다
      const at = (k) => W.STRUCTURES[k.split(':')[0]], kinds = [...Object.keys(W.STRUCTURES), ...(Q.get('only') || '').split(',').filter((k) => k.includes(':') && at(k))];
      const big = kinds.filter((k) => at(k).w >= 5);
      const small = kinds.filter((k) => at(k).w < 5);
      for (const list of [big, small]) {
        row('structures', list, (id) => at(id).w + 4, (id) => {
          const o = S.createStructure(id);
          const bb = new THREE.Box3().setFromObject(o);
          return { obj: o, h: bb.max.y, depth: at(id).d + 4 };
        });
      }
    }
  }
  if (want('house')) {
    // only=1..3 집 단계,  open=1 지붕과 앞벽 없이
    const H = await imp(() => import('../src/models/house.js'));
    if (H) row('house', ['1', '2', '3'], () => num('sp', 40), (id) => {
      const g = new THREE.Group(), e = H.buildHouse(+id), open = Q.get('open') === '1';
      g.add(e.floor, ...(open ? [e.walls.b, e.walls.l, e.walls.r] : [e.roof, ...Object.values(e.walls)]), ...Object.values(H.buildYard(+id)));
      return { obj: g, h: 6, depth: 36 };
    });
  }
  if (want('furniture')) {
    const F = await imp(() => import('../src/models/furniture.js')), D = await imp(() => import('@shared/home.js'));
    if (F && D) for (const at of [['bedding', 'wardrobe'], ['fence', 'pond'], ['t_club', 'dokbul']]) {
      const ids = D.FURN_IDS.slice(D.FURN_IDS.indexOf(at[0]), D.FURN_IDS.indexOf(at[1]) + 1).filter((id) => !ONLY || ONLY.includes(id));
      for (let i = 0; i < ids.length; i += num('per', 9)) row('furniture', ids.slice(i, i + num('per', 9)), (id) => D.FURN[id].w + num('sp', 0.6), (id) => {
        const o = F.createFurniture(id), bb = new THREE.Box3().setFromObject(o);
        return { obj: o, h: bb.max.y, depth: 2.2 };
      });
    }
  }
  if (want('beds')) {
    const F = await imp(() => import('../src/models/furniture.js')), D = await imp(() => import('@shared/home.js'));
    if (F && D) for (const st of [0, 1, 2]) row('beds', [...D.CROP_IDS, '빈 이랑'].filter((id) => !ONLY || ONLY.includes(id)), () => 3.8, (id) => ({ obj: F.mergeParts([{ e: F.bedGeo(D.CROPS[id] ? id : null, st, st === 1), m: new THREE.Matrix4() }], id), h: 0.8, depth: 1.4 }));
  }
  if (want('decks')) {
    const S = await imp(() => import('../src/models/structures.js'));
    const W = await imp(() => import('@shared/world.js'));
    if (S && W) {
      row('decks', W.DECKS.map((d) => d.id), () => 14, (id) => {
        const d = W.DECKS.find((k) => k.id === id);
        const o = S.createDeck(d);
        const g = new THREE.Group();
        o.position.y = 7.2;
        g.add(o);
        return { obj: g, h: 9, depth: d.len + 4 };
      });
    }
  }
  if (want('trees')) {
    const N = await imp(() => import('../src/models/nature.js'));
    if (N) {
      const T = N.getTreeTypes();
      row('trees', Object.keys(T), () => 7, (id) => {
        const t = T[id];
        const g = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(t.geometry, t.material);
          m.castShadow = true;
          m.position.set((i - 1) * 2.2, 0, (i % 2) * 1.6 - 0.8);
          m.rotation.y = i * 2.1;
          m.scale.setScalar(0.85 + i * 0.15);
          g.add(m);
        }
        return { obj: g, h: t.height, depth: 6 };
      });
      const R = N.getRockTypes();
      row('rocks', [...R.map((_, i) => 'rock' + i), 'bush'], () => 4, (id) => {
        const t = id === 'bush' ? N.getBushType() : R[Number(id.slice(4))];
        const g = new THREE.Group();
        const n = id === 'bush' ? 5 : 1;
        for (let i = 0; i < n; i++) {
          const m = new THREE.Mesh(t.geometry, t.material);
          m.castShadow = true;
          m.position.set((i - (n - 1) / 2) * 0.7, 0, (i % 2) * 0.5);
          m.rotation.y = i * 1.3;
          g.add(m);
        }
        return { obj: g, h: 1.6 };
      });
    }
  }
  if (want('nodes')) {
    const N = await imp(() => import('../src/models/nature.js'));
    const W = await imp(() => import('@shared/world.js'));
    if (N && W) {
      const list = [];
      for (const k of Object.keys(W.NODE_TYPES)) { list.push(k); list.push(k + ':off'); }
      row('nodes', list, () => 2.6, (id) => {
        const [k, off] = id.split(':');
        const n = N.createNode(k);
        if (off) n.setUp(false);
        return { obj: n.group, h: 1.8, node: n };
      });
    }
  }
  document.getElementById('help').textContent = errs.length ? errs.join(' | ') : (Q.get('labels') === '0' ? '' : 'show / only / anim / dur / freeze / move / tier / dead / stealth / cam / look');
  if (Q.get('labels') === '0') document.getElementById('help').style.display = 'none';
}

function placeCamera() {
  const c = bounds.isEmpty() ? new THREE.Vector3(0, 1, 0) : bounds.getCenter(new THREE.Vector3());
  const size = bounds.isEmpty() ? new THREE.Vector3(6, 2, 6) : bounds.getSize(new THREE.Vector3());
  let dist = Math.max(size.x * 0.75, size.z * 1.1, size.y * 2.2, 6) + 2, yaw = 0, pitch = 22;
  if (Q.has('cam')) { const [d, y, p] = Q.get('cam').split(',').map(Number); if (d) dist = d; if (y != null && !isNaN(y)) yaw = y; if (p != null && !isNaN(p)) pitch = p; }
  const look = Q.has('look') ? new THREE.Vector3(...Q.get('look').split(',').map(Number)) : new THREE.Vector3(c.x, Math.min(size.y * 0.45, 3), c.z);
  const yr = (yaw * Math.PI) / 180, pr = (pitch * Math.PI) / 180;
  camera.position.set(look.x + Math.sin(yr) * Math.cos(pr) * dist, look.y + Math.sin(pr) * dist, look.z + Math.cos(yr) * Math.cos(pr) * dist);
  controls.target.copy(look);
  controls.update();
  sun.target.position.copy(look);
  sun.position.set(look.x + 30, look.y + 55, look.z + 28);
  const s = Math.max(20, dist * 0.9);
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 200 });
  sun.shadow.camera.updateProjectionMatrix();
}

const v = new THREE.Vector3();
function updateLabels() {
  for (const it of items) {
    v.set(it.x, it.h + 0.25, it.z).project(camera);
    it.el.style.left = ((v.x + 1) / 2) * innerWidth + 'px';
    it.el.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
    it.el.style.display = v.z < 1 ? '' : 'none';
  }
}

function playAll() {
  if (!ANIM) return;
  const opts = {};
  if (Q.has('attack')) opts.attack = num('attack', 0);
  if (Q.get('loop') === '1') opts.loop = true;
  for (const it of items) if (it.model) it.model.play(ANIM, DUR, opts);
}

// strip 모드: 한 모델을 여러 개 복제해 동작의 여러 시점을 한 장에 늘어놓는다
//   strip=swordsman&anims=slashR,slashL&us=0.1,0.25,0.42,0.6,0.8   (몬스터 id 도 가능, dress=모습 글, anims 에 strike 를 쓰면 windup 뒤 strike)
async function buildStrip() {
  const id = Q.get('strip');
  const anims = (Q.get('anims') || ANIM || 'slashR').split(',');
  const us = (Q.get('us') || '0.1,0.25,0.4,0.55,0.75,0.95').split(',').map(Number);
  const C = await import('../src/models/character.js');
  const M = await import('../src/models/monster.js');
  const D = await import('@shared/monsters.js');
  const isMon = !!D.MONSTERS[id], HM = id.startsWith('horse:') ? await import('../src/models/horse.js') : null;     // horse:털빛:마구
  const sp = num('sp', isMon ? 2 + (D.MONSTERS[id].look.scale || 1) * 2.4 : 2.3);
  const step = 1 / 240;
  for (const spec of anims) {
    // 'strike:1' 처럼 쓰면 공격 번호를 줄마다 다르게 줄 수 있다
    const [an, atk] = spec.split(':');
    row(spec, us.map((u) => spec + '@' + u), () => sp, (key) => {
      const u = Number(key.split('@')[1]);
      const m = HM ? HM.createHorse(id.split(':')[1], +id.split(':')[2] || 0) : isMon ? M.createMonster(id) : C.NPC_LOOKS.includes(id) ? C.createCharacter({ npcLook: id }) : C.createCharacter(Q.get('dress') ? { classId: id, look: Q.get('dress'), two: TWO } : { classId: id, weaponTier: TIER, two: TWO });
      m.setMove(MOVE);
      if (Q.get('alert') === '1') m.alertT = 99;
      for (let t = 0; t < 0.4; t += step) m.update(step);
      const opts = { attack: atk != null ? Number(atk) : num('attack', 0), loop: Q.get('loop') === '1' };
      // walk/jog/run@위상: 충분히 걸린 뒤 걸음 위상이 u 가 되는 순간에서 멈춘다 (walk:빠르기 로 속력을 줄 수 있다)
      const pace = { walk: 1.4, jog: 3.2, run: m.refSpeed }[an];
      if (pace) { m.setMove((atk != null ? Number(atk) : pace) / m.refSpeed); for (let t = 0; t < 1.2; t += step) m.update(step); const goal = u % 1; for (let i = 0, p = m.cyc; i < 2000 && !(p <= goal && m.cyc >= goal && m.cyc - p < 0.5); i++) { p = m.cyc; m.update(step); } }
      else if (an === 'dead') { m.setDead(true); for (let t = 0; t < u * 0.8; t += step) m.update(step); }
      else if (an === 'strike') {
        m.play('windup', 0.5, opts); for (let t = 0; t < 0.6; t += step) m.update(step);
        m.play('strike', DUR, opts); for (let t = 0; t < u * DUR; t += step) m.update(step);
      } else { m.play(an, DUR, opts); for (let t = 0; t < u * DUR; t += step) m.update(step); }
      return { obj: m.group, model: null, h: m.height, depth: sp };
    });
  }
}

if (Q.has('strip')) await buildStrip(); else await build();
// 게임 엔진과 같은 식으로 등불 밝기를 준다(낮 0.25, 밤 1.85)
scene.traverse((o) => { if (o.isMesh && (o.name === 'lamp' || o.userData.lamp) && o.material.emissive) o.material.emissiveIntensity = night ? 1.85 : 0.25; });
placeCamera();
for (const it of items) {
  if (!it.model) continue;
  it.model.setMove(MOVE);
  if (Q.get('alert') === '1') it.model.alertT = 99;
  if (Q.get('dead') === '1') it.model.setDead(true);
  if (Q.get('stealth') === '1') it.model.setStealth(true);
}

const frozen = FREEZE != null || FIXT != null || Q.has('strip');
if (frozen) {
  // 고정 스텝으로 원하는 지점까지 진행한 뒤 멈춘다
  const step = 1 / 120;
  const settle = Q.get('dead') === '1' ? 1.2 : 0.4;
  for (let t = 0; t < settle; t += step) for (const it of items) it.model?.update(step);
  if (FIXT != null) {
    for (let t = 0; t < FIXT; t += step) for (const it of items) it.model?.update(step);
  }
  if (FREEZE != null && ANIM) {
    playAll();
    const end = FREEZE * DUR;
    for (let t = 0; t < end; t += step) for (const it of items) it.model?.update(step);
    if (Q.get('strike') === '1') {
      // 몬스터: windup 을 끝까지 채운 뒤 strike 의 FREEZE 지점
      for (const it of items) it.model?.play('strike', 0.3, { attack: num('attack', 0) });
      for (let t = 0; t < FREEZE * 0.3; t += step) for (const it of items) it.model?.update(step);
    }
  }
  if (Q.get('flash') === '1') for (const it of items) it.model?.flash();
}

let last = performance.now();
let acc = 0;
let frames = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += dt;
    if (ANIM && acc > DUR + 0.5) { acc = 0; playAll(); }
    for (const it of items) {
      it.model?.update(dt);
      it.extra?.node?.update?.(dt);
    }
  }
  controls.update();
  renderer.render(scene, camera);
  updateLabels();
  frames++;
  if (frames === 3) window.__ready = true;
  requestAnimationFrame(loop);
}
if (!frozen) playAll();
requestAnimationFrame(loop);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
