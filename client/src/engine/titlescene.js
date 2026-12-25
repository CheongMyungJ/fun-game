// 시작 화면의 무대: 해 질 녘, 바위 벼랑에 선 큰 범이 불 켜진 범골을 내려다본다. 마을에서는 풍등이 하나둘 떠오른다.
//   멀리 보이는 마을과 산은 실제 게임 세계이고, 앞쪽의 벼랑과 굽은 소나무, 범만 이 화면을 위해 놓는다.
import * as THREE from 'three';
import { TOWNS } from '@shared/world.js';
import { Builder, rng } from '../models/util.js';
import { kit, Part, finishKit, makeGroup } from '../models/structures.js';
import { rockBlob, limb, blade, leafCanopy, Cards, LEAF } from '../models/propkit.js';
import { createMountainTiger } from '../models/monster.js';
import { whenMonster } from '../models/bank.js';

export const TITLE_DAY = 0.7535;
export const DUSK_DAY = 0.7385;         // 해거름에서 해가 멈춘 때
export const STAR_DAY = 0.116;          // 미리내의 밤. 달이 비스듬히 떠 그림자가 진다
const T = TOWNS[0];
const EYE = new THREE.Vector3(T.x + 66, T.h + 19, T.z - 30), AIM = new THREE.Vector3(T.x - 10, T.h + 12, T.z + 10);
const ROCK = '#6c6a78', ROCKL = '#b9aeb0', MOSS = '#6f9a48';

function crag() {
  const K = kit(), B = K.B, P = new Part(K);
  const rocks = (to) => {
    const rock = (x, y, z, r, s, seed) => rockBlob(to, { p: [x, y, z], r, s, seed, detail: 2, cuts: 11, c0: ROCK, c1: ROCKL, moss: MOSS, mossAmt: 0.5, rough: 0.07 });
    rock(0, -2.2, 0, 3.1, [1.5, 0.82, 1.05], 5); rock(3.2, -2.9, 0.4, 2.7, [1.15, 0.95, 1.1], 8); rock(-3.6, -3.7, -0.3, 2.7, [1.2, 1, 1.1], 11);
    rock(0.4, -7, 0.2, 5.4, [1.1, 1, 0.95], 14); rock(5.6, -4.6, -0.4, 2.6, [1.1, 1.1, 1], 17); rock(-1.9, -0.55, -1.2, 0.62, [1.2, 0.8, 1], 19); rock(2.5, -0.5, 1.15, 0.5, [1.2, 0.8, 1], 21);
  };
  rocks(B);
  const probe = new Builder(); rocks(probe);
  // 벼랑 끝의 풀
  const R = rng(4), top = new THREE.Mesh(probe.build(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  for (let i = 0; i < 46; i++) {
    const x = -4 + R() * 9, z = -0.4 + R() * 2.4, y = floorAt(top, x, z);
    if (y < -1.6 || Math.hypot(x + 0.3, z - 0.45) < 1.5) continue;
    for (let k = 0; k < 6; k++) { const h = 0.22 + R() * 0.34, a = R() * 6.28; blade(B, [x + Math.cos(a) * 0.09, y - 0.05, z + Math.sin(a) * 0.09], [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], h, 0.055, '#5f9240', R() < 0.4 ? '#e0d27a' : '#a8cc60', { bow: 0.25 }); }
    if (R() < 0.35) P.orb(R() < 0.5 ? '#ffd9e6' : '#ffe07a', 0.075, x + 0.1, y + 0.32, z, [1, 0.6, 1], 6, 4);
  }
  // 굽은 소나무: 벼랑 뒤에서 자라 하늘 쪽으로 휘었다
  const b0 = '#5b3d33', b1 = '#9a6248', streak = '#3c2622';
  limb(B, [[4.9, -3.4, -0.6, 0.42], [5.0, -1.6, -0.5, 0.34], [4.4, 0.4, -0.5, 0.29], [4.7, 2.2, -0.7, 0.24], [3.9, 3.9, -0.7, 0.18], [2.7, 4.9, -0.8, 0.1]], { seg: 9, c0: b0, c1: b1, streak, seed: 3, cap: null });
  for (const pts of [[[4.45, 0.7, -0.5, 0.17], [5.7, 1.7, -0.3, 0.12], [6.9, 2.0, -0.2, 0.06]], [[4.6, 2.1, -0.7, 0.14], [3.3, 2.7, -0.4, 0.09], [2.3, 2.8, -0.2, 0.05]], [[4.3, 3.2, -0.7, 0.13], [5.5, 4.2, -0.9, 0.09], [6.3, 4.4, -1, 0.05]]]) limb(B, pts, { seg: 6, c0: b1, c1: b1, cap: null });
  K.F = { S: new Builder(), K: new Cards() };
  [[2.5, 5.05, -0.8, 1.15], [4.0, 5.15, -0.6, 0.95], [6.5, 4.75, -1.0, 1.2], [6.9, 2.3, -0.2, 1.05], [2.1, 3.05, -0.2, 0.85]].forEach(([x, y, z, r], n) => {
    const blobs = [[x, y, z, r, 0.44]];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + n * 1.7; blobs.push([x + Math.cos(a) * r * 0.8, y + (i % 2) * r * 0.08, z + Math.sin(a) * r * 0.8, r * (0.55 + 0.1 * ((i + n) % 3)), 0.5]); }
    leafCanopy(K.F.S, K.F.K, blobs, { c0: '#1f5a48', c1: '#4f9a54', hi: '#b7d66c', dark: '#163f3c', center: [x, y - r * 1.1, z], bend: 0.5, flat: 0.42, lump: 0.1, seed: 31 + n, cards: 2, inner: 1, size: 0.62 + r * 0.42, shrink: 0.78, skipBelow: -0.35, out: 0.04, jitter: 0.16, roll: 2.5, cells: LEAF.pine });
  });
  const g = makeGroup(finishKit(K), 'title-crag');
  g.userData.floor = Math.max(...[[-0.9, 0.9], [0.4, -0.2], [-0.6, 0.2], [0.1, 0.5]].map(([x, z]) => floorAt(top, x, z)));
  return g;
}

const _ray = new THREE.Raycaster();
function floorAt(mesh, x, z) { _ray.set(_v.set(x, 6, z), _d.set(0, -1, 0)); return _ray.intersectObject(mesh, false)[0]?.point.y ?? -9; }

// 풍등: 한지를 두른 등이 바람을 타고 떠오른다
const LAMPS = 26;
function skyLamps() {
  const g = new THREE.CylinderGeometry(0.42, 0.3, 0.95, 8, 1, false);
  const col = new Float32Array(g.attributes.position.count * 3), a = new THREE.Color('#ff9a3c'), b = new THREE.Color('#ffe9b4'), c = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) { c.copy(b).lerp(a, g.attributes.position.getY(i) / 0.95 + 0.5); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), LAMPS);
  m.frustumCulled = false; m.name = 'title-lamps';
  return m;
}

export class TitleScene {
  constructor(world) { this.world = world; this.g = null; this.t = 0; }

  _build() {
    const g = this.g = new THREE.Group();
    g.name = 'title';
    const dir = new THREE.Vector3().subVectors(AIM, EYE).setY(0).normalize(), right = new THREE.Vector3(-dir.z, 0, dir.x);
    this.right = right;
    // 카메라 바로 앞, 화면 가운데보다 왼쪽 아래
    const rock = this.rock = crag();
    rock.position.copy(EYE).addScaledVector(dir, 10.6).addScaledVector(right, -2.7); rock.position.y -= 3.6;
    rock.rotation.y = Math.atan2(-dir.x, -dir.z);
    g.add(rock);
    this.floor = rock.userData.floor;
    this.tiger = null;
    whenMonster('sangun').then(() => {
    const m = this.tiger = createMountainTiger();
    m.group.position.set(-0.3, this.floor + 0.02, 0.45); m.group.rotation.y = -Math.PI / 2 + 0.78;
    rock.add(m.group); m.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    });
    this.lamps = skyLamps(); g.add(this.lamps);
    const R = rng(77);
    this.fly = Array.from({ length: LAMPS }, (_, i) => ({ x: T.x + (R() - 0.5) * 70, z: T.z + (R() - 0.5) * 64, p: R(), v: 0.012 + R() * 0.008, w: R() * 7, s: 0.8 + R() * 0.7, i }));
    this.world.scene.add(g);
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }

  update(dt) {
    if (!this.g) this._build();
    this.g.visible = true;
    const t = this.t += dt, cam = this.world.camera, M = _m;
    // 숨 쉬듯 천천히 흔들리는 눈길. 세로로 긴 화면에서는 범이 가운데 오게 비낀다
    const wide = Math.min(1, Math.max(0, (cam.aspect - 1) / 0.9));
    cam.position.copy(EYE).addScaledVector(this.right, Math.sin(t * 0.11) * 1.1 - 2.6 * (1 - wide)); cam.position.y += Math.sin(t * 0.083 + 1) * 0.35;
    cam.lookAt(_v.copy(AIM).addScaledVector(this.right, Math.sin(t * 0.11) * 0.6 - 2.6 * (1 - wide)));
    cam.updateMatrixWorld();
    if (this.tiger) { this.tiger.update(dt); const b = this.tiger.bones, I = this.tiger.I, k = 0.28 + 0.16 * Math.sin(t * 0.19); b[I.neck].rotation.y += k; b[I.head].rotation.y += k; b[I.head].rotation.x -= 0.1; }
    for (const f of this.fly) {
      const k = (f.p + t * f.v) % 1, y = T.h + 2 + k * 62, fade = Math.min(1, k * 12, (1 - k) * 6);
      _v.set(f.x + Math.sin(t * 0.2 + f.w) * 2 - k * 16, y, f.z + Math.cos(t * 0.17 + f.w) * 2 + k * 6);
      _q.setFromEuler(_e.set(Math.sin(t * 0.7 + f.w) * 0.09, f.w, Math.cos(t * 0.6 + f.w) * 0.09));
      this.lamps.setMatrixAt(f.i, M.compose(_v, _q, _s.setScalar(f.s * fade + 0.001)));
    }
    this.lamps.instanceMatrix.needsUpdate = true;
  }
  hide() { if (this.g) this.g.visible = false; }
}
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _d = new THREE.Vector3();
