let metricsProvider = null;

export function setRealtimeMetricsProvider(providerFn) {
  metricsProvider = typeof providerFn === 'function' ? providerFn : null;
}

export function getRealtimeMetrics() {
  if (!metricsProvider) {
    return {
      liveRooms: 0,
      activeSockets: 0,
      avgLatencyMs: 0,
      rooms: [],
    };
  }
  return metricsProvider();
}
