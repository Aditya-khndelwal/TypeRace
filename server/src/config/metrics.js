import { monitorEventLoopDelay } from 'node:perf_hooks';
import { appCache } from '../services/cache.service.js';

let metricsProvider = null;
let shuttingDown = false;

const loopMonitor = monitorEventLoopDelay({ resolution: 20 });
loopMonitor.enable();

export function setShuttingDown(value) {
  shuttingDown = Boolean(value);
}

export function isShuttingDown() {
  return shuttingDown;
}

export function setRealtimeMetricsProvider(providerFn) {
  metricsProvider = typeof providerFn === 'function' ? providerFn : null;
}

export function getProcessObservability() {
  const mem = process.memoryUsage();
  const p95Ns = Number(loopMonitor.percentile(95)) || 0;
  return {
    uptimeSec: Math.round(process.uptime()),
    rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
    eventLoopP95Ms: Math.round((p95Ns / 1e6) * 100) / 100,
    cache: appCache.getStats(),
  };
}

export function getRealtimeMetrics() {
  const base = !metricsProvider
    ? {
        liveRooms: 0,
        activeSockets: 0,
        avgLatencyMs: 0,
        rooms: [],
      }
    : metricsProvider();

  return {
    ...base,
    process: getProcessObservability(),
  };
}
