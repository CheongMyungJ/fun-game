// 캐릭터 저장 대기열. 같은 캐릭터의 저장은 순서대로, 밀리면 마지막 것만 남긴다.
// DB 가 잠시 끊겨도 버리지 않고 다시 시도하며, 접속 전과 서버 종료 때는 flush 로 끝나기를 기다린다.
export class SaveQueue {
  constructor(db, { log, onLost = () => {} }) {
    this.db = db;
    this.log = log;
    this.onLost = onLost;       // 다른 서버/접속이 주인이 되어 저장이 거부됨
    this.map = new Map();       // charId → { next, running, tries }
    this.failures = 0;          // 연속 실패 수(상태 점검용)
    this.saved = 0;
    this.hurryUntil = 0;        // 이때까지는 모두 서둘러 다시 시도한다(서버 종료)
  }

  put(charId, rev, level, xp, data) {
    let e = this.map.get(charId);
    if (!e) { e = { next: null, running: null, tries: 0, wake: null, hurryUntil: 0 }; this.map.set(charId, e); }
    e.next = { rev, level, xp, data };
    if (!e.running) e.running = this._run(charId, e);
  }

  async _run(charId, e) {
    while (e.next) {
      const job = e.next;
      e.next = null;
      try {
        const ok = await this.db.saveCharacter(charId, job.rev, job.level, job.xp, job.data);
        e.tries = 0; this.failures = 0; this.saved++;
        if (!ok) this.onLost(charId, job.rev);
      } catch (err) {
        this.failures++;
        e.tries++;
        this.log.error('캐릭터 저장 실패(다시 시도)', { charId, tries: e.tries, err });
        if (!e.next) e.next = job;     // 그사이 새 저장이 들어왔으면 그것으로
        const hurry = Date.now() < Math.max(this.hurryUntil, e.hurryUntil);
        const wait = hurry ? 400 : Math.min(15000, 300 * 2 ** Math.min(6, e.tries));
        await new Promise((r) => { const t = setTimeout(r, wait); e.wake = () => { clearTimeout(t); r(); }; });
        e.wake = null;
      }
    }
    e.running = null;
    if (!e.next) this.map.delete(charId);
  }

  get pending() { return this.map.size; }

  // 이 캐릭터의 저장이 모두 끝날 때까지 기다린다. 시간 안에 못 끝내면 false
  async flush(charId, timeoutMs = 8000) {
    const e = this.map.get(charId);
    if (!e || !e.running) return true;
    e.hurryUntil = Date.now() + timeoutMs;
    e.wake?.();   // 다음 시도를 기다리며 쉬고 있으면 바로 깨운다
    return Promise.race([e.running.then(() => true), new Promise((r) => { setTimeout(() => r(false), timeoutMs).unref?.(); })]);
  }
  async flushAll(timeoutMs = 8000) {
    const end = this.hurryUntil = Date.now() + timeoutMs;
    for (const e of this.map.values()) e.wake?.();
    while (this.map.size && Date.now() < end) {
      await Promise.race([Promise.allSettled([...this.map.values()].map((e) => e.running)), new Promise((r) => { setTimeout(r, Math.max(50, end - Date.now())); })]);
    }
    return this.map.size === 0;
  }
}
