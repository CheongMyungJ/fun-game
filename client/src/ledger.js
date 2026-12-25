// 사냥 장부(shared/tally.js)를 놀이에 잇는다: 자동사냥을 켜면 적기 시작하고, 끄면 결과를 알린다
import { state, events } from './state.js';
import { TALLY, newTally, tallyLoot, tallyPot, tallySum, worthShowing } from '@shared/tally.js';

export class Ledger {
  constructor() {
    this.cur = null; this.last = null; this.due = 0;       // 지금 적는 장부, 지난 장부, 결과를 띄울 때
    events.on('auto', (on) => (on ? this.open() : this.close()));
    events.on('loot', (m) => { if (this.cur && !this.cur.end && (m.m || m.src)) tallyLoot(this.cur, m); });
    events.on('potion', (id) => { if (this.cur && !this.cur.end) tallyPot(this.cur, id); });
  }
  get live() { return this.cur && !this.cur.end ? this.cur : null; }
  get book() { return this.live || this.last; }
  sum(t = this.book) { return t && state.me ? tallySum(t, Date.now(), state.me) : null; }
  open() {
    const now = Date.now(), t = this.cur; this.due = 0;
    if (this.live) return;
    if (t && t.end && now - t.end < TALLY.again) { t.off += now - t.end; t.end = 0; return; }
    this.cur = newTally(now, state.me);
  }
  close() {
    const t = this.live; if (!t) return;
    t.end = Date.now(); if (state.me?.dead) t.falls++;
    if (!worthShowing(this.sum(t))) return;
    this.last = t; this.due = Date.now() + 700;
  }
  // 쓰러져 있거나 다른 장면이 떠 있으면 끝날 때까지 기다린다
  update(busy) { if (this.due && Date.now() > this.due && !busy && !state.me?.dead) { this.due = 0; events.emit('tally', this.last); } }
  reset() { this.cur = this.last = null; this.due = 0; }
}
