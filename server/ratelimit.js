// 메모리 요청 제한. 창(window) 안에서 max 번까지 허용한다.
export class RateLimiter {
  constructor() {
    this.m = new Map();
    this.timer = setInterval(() => this.sweep(), 60000);
    this.timer.unref();
  }
  // 한 번 센 뒤 한도를 넘었으면 true
  hit(key, max, windowMs) {
    const now = Date.now();
    let b = this.m.get(key);
    if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; this.m.set(key, b); }
    return ++b.n > max;
  }
  // 세지 않고 이미 한도에 찼는지만 본다
  full(key, max) {
    const b = this.m.get(key);
    return !!b && Date.now() <= b.reset && b.n >= max;
  }
  clear(key) { this.m.delete(key); }
  undo(key) { const b = this.m.get(key); if (b && b.n > 0) b.n--; }
  sweep() { const now = Date.now(); for (const [k, b] of this.m) if (now > b.reset) this.m.delete(k); }
}
