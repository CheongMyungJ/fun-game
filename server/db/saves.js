// 캐릭터 저장 대기열. 같은 캐릭터의 저장은 순서대로, 밀리면 마지막 것만 남긴다.
// DB 가 잠시 끊겨도 버리지 않고 다시 시도하며, 접속 전과 서버 종료 때는 flush 로 끝나기를 기다린다.
//
// 장터·우편처럼 캐릭터 자료와 다른 표가 함께 바뀌어야 하는 일은 extra 로 딸려 보낸다: { op: 겹치지 않는 이름, kind, run(t), done?(결과), fail?(까닭) }
//   run 은 저장과 같은 묶음(트랜잭션) 안에서 돈다. 그래서 서버가 어느 순간 꺼져도 물건이 두 곳에 있거나 사라지지 않는다.
//   뒤에 온 저장이 앞의 것을 대신할 때도 extra 는 버리지 않고 이어 붙인다.
//   run 이 Refused 를 던지면 묶음 전체가 없던 일이 된다. fail 은 미리 바꿔 둔 메모리를 되돌리고 반드시 다시 저장해야 한다.
//   되돌릴 수 없으면 'drop' 을 돌려준다(기다리던 저장도 버린다).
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

  put(charId, rev, level, xp, data, extra = null) {
    let e = this.map.get(charId);
    if (!e) { e = { next: null, running: null, tries: 0, wake: null, hurryUntil: 0 }; this.map.set(charId, e); }
    e.next = { rev, level, xp, data, extras: [...(e.next?.extras || []), ...(extra ? [extra] : [])] };
    if (!e.running) e.running = this._run(charId, e);
  }

  async _run(charId, e) {
    while (e.next) {
      const job = e.next;
      e.next = null;
      try {
        const ok = await this.db.saveCharacter(charId, job.rev, job.level, job.xp, job.data, job.extras);
        e.tries = 0; this.failures = 0; this.saved++;
        if (!ok) this.onLost(charId, job.rev);
        else job.extras.forEach((x, i) => { try { x.done?.(ok[i]); } catch (err) { this.log.error('저장 뒤처리 실패', { charId, kind: x.kind, err }); } });
      } catch (err) {
        if (err.extra) { this._refused(e, job, err); continue; }
        this.failures++;
        e.tries++;
        this.log.error('캐릭터 저장 실패(다시 시도)', { charId, tries: e.tries, err });
        if (!e.next) e.next = job;     // 그사이 새 저장이 들어왔으면 그것으로
        else e.next.extras = [...job.extras, ...e.next.extras];
        const hurry = Date.now() < Math.max(this.hurryUntil, e.hurryUntil);
        const wait = hurry ? 400 : Math.min(15000, 300 * 2 ** Math.min(6, e.tries));
        await new Promise((r) => { const t = setTimeout(r, wait); e.wake = () => { clearTimeout(t); r(); }; });
        e.wake = null;
      }
    }
    e.running = null;
    if (!e.next) this.map.delete(charId);
  }

  // 딸린 일 하나가 거절됐다: 그것만 빼고 나머지를 이어 간다
  _refused(e, job, err) {
    const bad = err.extra;
    let how;
    try { how = bad.fail?.(err); } catch (e2) { this.log.error('거절된 거래 되돌리기 실패', { kind: bad.kind, err: e2 }); }
    if (how === 'drop') { e.next = null; return; }
    if (!e.next) e.next = { ...job, extras: [] };
    e.next.extras = [...job.extras.filter((x) => x !== bad), ...e.next.extras];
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
