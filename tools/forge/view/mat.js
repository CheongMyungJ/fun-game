// 사진 재질(공용 저작물): npm aframe-enviropacks(Poly Haven·ambientCG, CC0)에서 푼 것
import * as THREE from 'three'; const TL = new THREE.TextureLoader(), B = '/tx/';
const T = async (u, s) => { const t = await TL.loadAsync(B + u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
export const set = async (d, c, n, r, a) => ({ map: await T(`${d}/${c}`, 1), normalMap: await T(`${d}/${n}`), roughnessMap: await T(`${d}/${r}`), ...(a ? { ao: await T(`${d}/${a}`) } : {}) });
export const ph = (n, ao = 'ao') => set(`${n}_2k_jpg`, `${n}_diff_2k.jpg`, `${n}_nor_2k.jpg`, `${n}_rough_2k.jpg`, `${n}_${ao}_2k.jpg`);
