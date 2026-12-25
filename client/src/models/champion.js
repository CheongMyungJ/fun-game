// 비무장 문 옆에 선 지난주의 장원: 그 사람의 겉모습에 어사화를 씌우고, 꽃 두른 돌 받침 위에 세운다. 이레마다 사람이 바뀐다
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { strHash } from './util.js';
import { kit, finishKit, makeGroup, podium, Part, C } from './structures.js';
import { floorAt } from '../engine/terrain.js';
import { LAUREL } from '@shared/bimu.js';

const TOP = 0.62;
let stone = null;
function pedestal() {
  if (!stone) {
    const K = kit(), P = new Part(K); P.cyl(C.stone, 1.22, 1.32, 0.2, 24, 0, 0.1, 0); P.cyl('#b9b8ae', 1.0, 1.08, 0.32, 24, 0, 0.36, 0); P.cyl('#c9c7bb', 1.12, 1.04, 0.12, 24, 0, TOP - 0.06, 0);
    P.cyl('#d8462f', 1.1, 1.1, 0.05, 24, 0, 0.25, 0); P.cyl('#2f62c0', 1.015, 1.02, 0.05, 24, 0, 0.5, 0);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, x = Math.sin(a) * 1.17, z = Math.cos(a) * 1.17, c = ['#ff7a8a', '#ffd25e', '#ffffff', '#ff9ac0'][i % 4]; P.orb('#4f9a5e', 0.12, x, 0.2, z, [1, 0.6, 1], 8, 6); for (let k = 0; k < 4; k++) { const b = (k / 4) * Math.PI * 2 + i; P.orb(c, 0.05, x + Math.cos(b) * 0.055, 0.29, z + Math.sin(b) * 0.055, [1, 0.6, 1], 7, 5); } P.orb('#ffe27a', 0.032, x, 0.315, z, null, 6, 5); }
    stone = finishKit(K);
  }
  return makeGroup(stone, 'champion');
}
export function champion(ents, ent, e) {
  const look = (e.lk || '').split('.'); look[1] = 'eosahwa'; while (look.length < 7) look.push('');
  const g = floorAt(ent.x, ent.z), base = pedestal(); ent.altY = ent.wantY = g + TOP; ent.statue = true; ent.name = e.n || '';
  ents._attach(ent, createCharacter({ classId: e.c || 'swordsman', look: look.join('.'), seed: strHash(e.n || 'x') }));
  base.position.set(0, -TOP, 0); ent.group.add(base); ent.radius = 1.3;
  ent.plate = ents._plate('p-npc p-laurel', `<div class="pl-title"><i class="pl-lau l1">${LAUREL[0].name}</i>지난주 비무의 첫째</div><div class="pl-name"></div>`); ent.plate.querySelector('.pl-name').textContent = ent.name;
}
