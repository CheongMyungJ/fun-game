// 서버 상태 지표(Prometheus 형식). METRICS_TOKEN 을 정했을 때만 /metrics 로 볼 수 있다.
import { monitorEventLoopDelay } from 'node:perf_hooks';

export function createMetrics() {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  const ticks = new Float32Array(1200);   // 최근 1분(20Hz)
  let n = 0;
  const m = {
    errors: 0, clientErrors: 0, logins: 0, chats: 0, reports: 0, moveRejects: 0, droppedSockets: 0,
    world: null, saves: null, sockets: () => 0,
    tick(ms) { ticks[n++ % ticks.length] = ms; },
    tickStats() {
      const len = Math.min(n, ticks.length);
      if (!len) return { avg: 0, p99: 0, max: 0 };
      const a = Array.from(ticks.subarray(0, len)).sort((x, y) => x - y);
      let sum = 0;
      for (const v of a) sum += v;
      return { avg: sum / len, p99: a[Math.min(len - 1, Math.floor(len * 0.99))], max: a[len - 1] };
    },
    render() {
      const t = m.tickStats(), mem = process.memoryUsage(), w = m.world;
      const rows = {
        players_online: w?.players.size ?? 0, sockets_open: m.sockets(), parties: w?.parties.size ?? 0, projectiles: w?.projectiles.length ?? 0,
        tick_ms_avg: t.avg.toFixed(3), tick_ms_p99: t.p99.toFixed(3), tick_ms_max: t.max.toFixed(3),
        event_loop_delay_ms_p99: (loop.percentile(99) / 1e6).toFixed(2),
        memory_rss_bytes: mem.rss, memory_heap_bytes: mem.heapUsed, uptime_seconds: Math.round(process.uptime()),
        saves_pending: m.saves?.pending ?? 0, saves_total: m.saves?.saved ?? 0, save_failures: m.saves?.failures ?? 0,
        errors_total: m.errors, client_errors_total: m.clientErrors, logins_total: m.logins, chats_total: m.chats, reports_total: m.reports,
        move_rejects_total: m.moveRejects, dropped_sockets_total: m.droppedSockets,
      };
      return Object.entries(rows).map(([k, v]) => `tigerhill_${k} ${v}`).join('\n') + '\n';
    },
  };
  return m;
}
