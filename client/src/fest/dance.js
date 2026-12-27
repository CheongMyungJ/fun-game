// 강강술래: 손을 잡고 달등을 돌며 발을 맞춘다. 장단의 셈과 화면은 밤장의 장단(nm/beat.js)을 그대로 쓰고, 둥글게 도는 사람들만 여기서 그린다
import { GANG, FEST } from '@shared/festival.js';
import { toWorld } from '@shared/nightmarket.js';
import { net } from '../net.js';
import { DrumGame } from '../nm/beat.js';
import { createCharacter } from '../models/character.js';
import { groundAt } from '../engine/terrain.js';
import { DANCE } from './place.js';

const PI = Math.PI, N = 9, LOOKS = ['villager_f', 'child', 'lady', 'potter', 'granny', 'carpenter', 'painter', 'tailor'], CALL = ['달 떠온다, 달 떠온다', '동해 동천 달 떠온다', '하늘에는 별이 총총', '대밭에는 대도 총총', '뛰어 보세, 뛰어 보세', '윽신윽신 뛰어 보세'];
export class RingDance extends DrumGame {
  constructor(nm, seed) { super(nm, GANG, seed); }
  // 마당: 나와 여덟 사람이 둥글게 선다
  scene() {
    const g = this.game; this.words = ['왼발', '오른발', '뛰기']; this.heads2 = ['왼발', '오른발']; this.tapS = ['stamp', 'stamp']; this.center = toWorld(FEST, DANCE.x, DANCE.z); this.me = g.ents.me; this.turn = 0; this.spd = 0; this.crew = []; this.hop = 0; this.line = 0;
    const lead = this.nm.who('dance'); if (lead) { lead.over = this; lead.m.stop(); lead.m.play('f_ring', 9999, { loop: true }); this.crew.push({ m: lead.m, f: lead }); } while (this.crew.length < N - 1) { const m = createCharacter({ npcLook: LOOKS[this.crew.length % LOOKS.length], seed: 31 + this.crew.length * 13 }); m.inWorld = true; g.world.scene.add(m.group); m.play('f_ring', 9999, { loop: true }); m.setExpr?.('joy'); this.crew.push({ m, mine: true }); }
    this.me.model.play('f_ring', 9999, { loop: true }); this.me.model.setExpr?.('joy');
  }
  guide(dot, R, B) { return ['fgang', '강강술래', [[dot(R, '왼'), '붉은 발은 화면 왼쪽', '왼손으로 톡'], [dot(B, '오른'), '푸른 발은 화면 오른쪽', '오른손으로 톡'], [dot(`linear-gradient(90deg,${R} 50%,${B} 50%)`, '뛰기'), '반반은 양쪽을 함께', '다 같이 뛰어오릅니다']]]; }
  send() { net.send({ t: 'fest', a: 'done', m: this.moves }); }
  _cam() { const c = this.center, y = groundAt(...c), a = this.game.world.camera.aspect; this.game.cam.talk({ x: c[0], y: y + (this.done ? 1.5 : 1.75), z: c[1], yaw: FEST.r + PI + 0.12 + Math.sin(this.vis * 0.16) * 0.16, pitch: this.done ? 0.16 : 0.24, dist: a > 1.9 ? 8.4 : 9, fov: 42 }); }
  after(dt) {
    this.vis += dt; const g = this.game, sl = this.song.slot * this.song.beat, run = this.p0 && !this.over, c = this.center, R = DANCE.r - this.hop * 0.25, live = run && this.t > 1200; this.spd += ((live ? 0.26 + Math.min(1, this.b.combo / 40) * 0.2 + this.t / 60000 * 0.4 : this.over ? 0.12 : 0.08) - this.spd) * Math.min(1, dt * 1.5); this.turn += this.spd * dt; this.hop = Math.max(0, this.hop - dt * 3.4); if (this.press[0] > 0.9 && this.press[1] > 0.6) this.hop = 1;
    const st = run ? this.t / sl : this.vis * 1.6, up = Math.sin(Math.min(1, this.hop) * PI) * 0.3, put = (m, grp, i) => { const a = this.turn + i / N * PI * 2, x = c[0] + Math.sin(a) * R, z = c[1] + Math.cos(a) * R; m.st = st + (i % 2 ? 0.04 : 0); m.hop = 0.25 + Math.min(1, this.b.combo / 40) * 0.6; grp.position.set(x, groundAt(x, z) + up * (0.8 + (i % 3) * 0.12), z); grp.rotation.set(0, a + PI + 0.12, 0); return [x, z]; };
    const [mx, mz] = put(this.me.model, this.me.group, 0); void mx; void mz; this.crew.forEach((q, i) => { const [x, z] = put(q.m, q.m.group, i + 1); if (q.mine) q.m.update(dt); else { q.f.gx = x; q.f.gz = z; q.f.gy = groundAt(x, z); } }); this._cam();
    // 메기는 소리: 네 장단마다 한 마디
    if (live) { const b = Math.floor((this.t - 2400) / (this.song.pats[0].length * this.song.slot) / 2); if (b >= 0 && b !== this.line) { this.line = b; const f = this.crew[0].f; if (f) this.nm.tell(f, b % 2 ? '강강술래!' : CALL[(b / 2 | 0) % CALL.length], 2.4); } }
    if (this.over && !this.done && (this.wait -= dt) < 0 && this.res) { this.done = true; const r = this.res; this.x.classList.remove('gone'); if (r.star) g.sfx.play('nmCheer'); for (const q of this.crew) q.m.play(r.star ? 'e_cheer' : 'e_laugh', 9999, { loop: true }); this.me.model.play(r.star ? 'e_cheer' : 'e_laugh', 9999, { loop: true }); this.sheet(1, 0, r.star === 3 ? '달도 함께 돌았습니다!' : r.star ? '한마음으로 돌았습니다' : '발이 엉켰습니다', r.star === 3 ? '선소리꾼이 목이 다 쉬도록 노래했습니다.' : '발 그림이 하얀 고리에 겹칠 때 누르세요. 손만 놓지 않으면 됩니다.', [['딱 맞힘', this.b.fine], ['가장 길게', this.b.best]]); }
  }
  shadows(c) { for (const q of this.crew) if (q.mine) c.add(q.m.group.position.x, groundAt(q.m.group.position.x, q.m.group.position.z), q.m.group.position.z, 0.46); }
  close() { super.close(); for (const q of this.crew) if (q.mine) { q.m.group.removeFromParent(); q.m.dispose?.(); } this.me.model.st = undefined; }
}
