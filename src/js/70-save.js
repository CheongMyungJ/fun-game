// ===== 저장: 브라우저에 즉시, 가능하면 클라우드에도 =====
// 클라우드 저장은 claude.ai 아티팩트로 열었을 때만 동작한다(없으면 조용히 건너뜀).
const SAVE_KEY = 'abyss-expedition-v1';
const Store = {
  cloud: 'checking',   // checking → on | off
  doc: null, local: null, remote: null,
  dirty: false, pushing: false, lastPush: 0, tt: 0, pt: 0,

  readLocal() {
    try { const t = localStorage.getItem(SAVE_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  },
  // 이 브라우저의 저장과 클라우드 저장 중 더 최근 것
  best() {
    const a = this.local, b = this.remote;
    if (a && b) return (b.at || 0) > (a.at || 0) ? b : a;
    return a || b || null;
  },
  save(now) {
    if (!S) return;
    clearTimeout(this.tt); this.tt = 0;
    S.at = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 저장소를 못 써도 게임은 계속 */ }
    this.local = S;
    this.dirty = true;
    this.schedulePush(now);
  },
  // 곧 저장(연속된 행동은 한 번으로 묶는다)
  touch() { if (!this.tt) this.tt = setTimeout(() => this.save(false), 400); },

  schedulePush(now) {
    if (!this.doc) return;
    clearTimeout(this.pt);
    this.pt = setTimeout(() => this.push(), now ? 0 : Math.max(0, 15000 - (Date.now() - this.lastPush)));
  },
  async push() {
    if (!this.doc || !this.dirty || !S || this.pushing) return;
    this.pushing = true; this.dirty = false; this.lastPush = Date.now();
    try {
      await this.doc.set({ at: S.at, state: JSON.parse(JSON.stringify(S)) });
    } catch (e) {
      const c = e && e.code;
      if (c === 'unavailable' || c === 'resource_exhausted') this.dirty = true;   // 잠시 뒤 다시
      else { this.doc = null; this.cloud = 'off'; }
    }
    this.pushing = false;
    if (this.dirty) this.schedulePush(false);
  },
  async init() {
    const off = () => { if (this.cloud === 'checking') this.cloud = 'off'; };
    try {
      const c = window.claude;
      if (!c || typeof c.use !== 'function') return off();
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      if (!db || !user) return off();
      const id = await user.id();
      if (!id) return off();
      const doc = db.doc('data/users/' + id + '/save');
      const snap = await doc.get();
      if (snap.exists) {
        const d = snap.data();
        if (d && d.state && d.state.hero) this.remote = JSON.parse(JSON.stringify(d.state));
      }
      this.doc = doc; this.cloud = 'on';
      if (S && this.dirty) this.schedulePush(true);
    } catch (e) { off(); }
  },
};
