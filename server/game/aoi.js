// 관심 영역(AOI) 격자. 한 셀은 AOI_CELL 미터이며 주변 3x3 셀이 서로 보인다.
import { WORLD } from '../../shared/world.js';
import { AOI_CELL } from '../../shared/constants.js';

const N = Math.ceil(WORLD.size / AOI_CELL);

// 엔티티가 있는 격자. 시련처럼 따로 떨어진 공간은 저마다 격자를 가진다(e.grid)
export const gridOf = (world, e) => e.grid || world.grid;

export class Grid {
  constructor() {
    this.n = N;
    this.cells = [];
    for (let i = 0; i < N * N; i++) this.cells.push({ players: new Set(), others: new Set() });
  }

  cellOf(x, z) {
    let cx = Math.floor((x + WORLD.half) / AOI_CELL);
    let cz = Math.floor((z + WORLD.half) / AOI_CELL);
    cx = cx < 0 ? 0 : cx >= N ? N - 1 : cx;
    cz = cz < 0 ? 0 : cz >= N ? N - 1 : cz;
    return cz * N + cx;
  }

  add(e) {
    e.cell = this.cellOf(e.x, e.z);
    const c = this.cells[e.cell];
    (e.isPlayer ? c.players : c.others).add(e);
  }

  remove(e) {
    if (e.cell < 0) return;
    const c = this.cells[e.cell];
    (e.isPlayer ? c.players : c.others).delete(e);
    e.cell = -1;
  }

  update(e) {
    const cell = this.cellOf(e.x, e.z);
    if (cell === e.cell) return;
    if (e.cell >= 0) {
      const old = this.cells[e.cell];
      (e.isPlayer ? old.players : old.others).delete(e);
    }
    e.cell = cell;
    const c = this.cells[cell];
    (e.isPlayer ? c.players : c.others).add(e);
  }

  // cell 주변 (2*range+1)^2 셀에 대해 fn(cell) 호출
  forNear(cell, fn, range = 1) {
    if (cell < 0) return;
    const cx = cell % N, cz = (cell / N) | 0;
    for (let dz = -range; dz <= range; dz++) {
      const z = cz + dz;
      if (z < 0 || z >= N) continue;
      for (let dx = -range; dx <= range; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= N) continue;
        fn(this.cells[z * N + x]);
      }
    }
  }
}
