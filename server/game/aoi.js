// 관심 영역(AOI) 격자. 한 셀은 AOI_CELL 미터이며 주변 3x3 셀이 서로 보인다.
import { WORLD } from '../../shared/world.js';
import { AOI_CELL } from '../../shared/constants.js';

const N = Math.ceil(WORLD.w / AOI_CELL), M = Math.ceil(WORLD.d / AOI_CELL);      // 칸 수: 동서, 남북

// 엔티티가 있는 격자. 시련처럼 따로 떨어진 공간은 저마다 격자를 가진다(e.grid)
export const gridOf = (world, e) => e.grid || world.grid;
// 섬거북 싸움터는 땅(run.grid)과 등 위(run.top), 두 층이 같은 자리에 겹쳐 있다. 서로 보이지만 닿지는 않는다
export const onTop = (e) => !!e.run?.top && e.grid === e.run.top;
export const otherLayer = (e) => (e.run?.top ? (e.grid === e.run.top ? e.run.grid : e.run.top) : null);

export class Grid {
  constructor() {
    this.n = N; this.rows = M;
    this.cells = new Array(N * M);      // 칸은 무언가 들어올 때 만든다(시련마다 격자를 따로 가지므로)
  }

  at(i) { return this.cells[i] || (this.cells[i] = { players: new Set(), others: new Set() }); }

  cellOf(x, z) {
    let cx = Math.floor((x - WORLD.x0) / AOI_CELL);
    let cz = Math.floor((z - WORLD.z0) / AOI_CELL);
    cx = cx < 0 ? 0 : cx >= N ? N - 1 : cx;
    cz = cz < 0 ? 0 : cz >= M ? M - 1 : cz;
    return cz * N + cx;
  }

  add(e) {
    e.cell = this.cellOf(e.x, e.z);
    const c = this.at(e.cell);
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
    const c = this.at(cell);
    (e.isPlayer ? c.players : c.others).add(e);
  }

  // cell 주변 (2*range+1)^2 셀에 대해 fn(cell) 호출
  forNear(cell, fn, range = 1) {
    if (cell < 0) return;
    const cx = cell % N, cz = (cell / N) | 0;
    for (let dz = -range; dz <= range; dz++) {
      const z = cz + dz;
      if (z < 0 || z >= M) continue;
      for (let dx = -range; dx <= range; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= N) continue;
        const c = this.cells[z * N + x];
        if (c) fn(c);
      }
    }
  }
}
