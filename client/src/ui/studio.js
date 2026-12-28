// 메뉴 안의 3D 그림에 함께 쓰는 작은 무대: 조명, 카메라, 게임 세계 효과를 잠깐 끄고 그리기
import * as THREE from 'three';
import { env } from '../models/util.js';

const NONE = new THREE.Color(0, 0, 0);

export const makeRenderer = () => {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  r.setClearColor(0x000000, 0);
  return r;
};

export class Studio {
  constructor(fov) {
    this.scene = new THREE.Scene();
    this.scene.add(this.hemi = new THREE.HemisphereLight(0xe4ecff, 0xa69a92, 1.55));
    const key = this.key = new THREE.DirectionalLight(0xfff3e0, 1.9);
    key.position.set(2.5, 4, 3.5);
    this.scene.add(key);
    this.cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 30);
  }

  // (0, y, 0) 을 가운데 두고 위아래로 span 만큼 담는다. rise: 카메라를 얼마나 높이 둘지
  aim(y, span, aspect, rise = 0.12, x = 0) {
    const c = this.cam;
    c.aspect = aspect;
    c.position.set(x, y + rise, span / (2 * Math.tan((c.fov * Math.PI) / 360)));
    c.lookAt(x, y, 0);
    c.updateProjectionMatrix();
  }

  // 등불 빛·구름 그림자·테두리의 햇살은 게임 세계의 것이므로 여기서는 잠깐 끈다
  render(r) {
    const lampK = env.uLampK.value, cloudK = env.uCloud.value.z, sun = env.uAirSun.value;
    env.uLampK.value = 0; env.uCloud.value.z = 0; env.uAirSun.value = NONE;
    r.render(this.scene, this.cam);
    env.uLampK.value = lampK; env.uCloud.value.z = cloudK; env.uAirSun.value = sun;
  }
}
