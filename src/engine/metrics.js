import { DEFAULTS } from '../config/defaults.js';

export function createMetrics() {
  const state = {
    totalRequests: 0,
    successCount: 0,
    errorCount: 0,
    latencies: [],         // rolling window
    statusCodes: new Map(),
    errors: [],            // last 20 error messages
    recentRequests: [],    // last 20 request log entries
    rpsWindow: [],         // timestamps for sliding 1-second RPS window
    startTime: Date.now(),
    minLatency: Infinity,
    maxLatency: 0,
    sumLatency: 0,
  };

  function recordSuccess(latencyMs, statusCode) {
    state.totalRequests++;
    state.successCount++;

    state.latencies.push(latencyMs);
    if (state.latencies.length > DEFAULTS.latencyWindowSize) {
      state.latencies.shift();
    }

    state.sumLatency += latencyMs;
    if (latencyMs < state.minLatency) state.minLatency = latencyMs;
    if (latencyMs > state.maxLatency) state.maxLatency = latencyMs;

    state.statusCodes.set(statusCode, (state.statusCodes.get(statusCode) ?? 0) + 1);

    const now = Date.now();
    state.rpsWindow.push(now);
    cleanRpsWindow(now);

    state.recentRequests.push({ time: now, status: statusCode, latency: Math.round(latencyMs) });
    if (state.recentRequests.length > 20) state.recentRequests.shift();
  }

  function recordError(message) {
    state.totalRequests++;
    state.errorCount++;

    const now = Date.now();
    state.rpsWindow.push(now);
    cleanRpsWindow(now);

    state.errors.push(message);
    if (state.errors.length > 20) state.errors.shift();

    state.recentRequests.push({ time: now, status: 'ERR', latency: null, error: message });
    if (state.recentRequests.length > 20) state.recentRequests.shift();
  }

  function cleanRpsWindow(now) {
    const cutoff = now - 1000;
    let i = 0;
    while (i < state.rpsWindow.length && state.rpsWindow[i] < cutoff) i++;
    if (i > 0) state.rpsWindow.splice(0, i);
  }

  function percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const idx = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, idx)];
  }

  function snapshot() {
    const now = Date.now();
    cleanRpsWindow(now);

    const sorted = [...state.latencies].sort((a, b) => a - b);
    const elapsed = (now - state.startTime) / 1000;

    const statusCodes = {};
    for (const [code, count] of state.statusCodes) {
      statusCodes[code] = count;
    }

    return {
      totalRequests: state.totalRequests,
      successCount: state.successCount,
      errorCount: state.errorCount,
      errorRate: state.totalRequests > 0 ? (state.errorCount / state.totalRequests) * 100 : 0,
      liveRps: state.rpsWindow.length,
      avgLatency: state.successCount > 0 ? state.sumLatency / state.successCount : 0,
      p50: percentile(sorted, 50),
      p90: percentile(sorted, 90),
      p99: percentile(sorted, 99),
      minLatency: state.minLatency === Infinity ? 0 : state.minLatency,
      maxLatency: state.maxLatency,
      statusCodes,
      errors: [...state.errors],
      recentRequests: [...state.recentRequests],
      elapsed,
      startTime: state.startTime,
    };
  }

  return { recordSuccess, recordError, snapshot };
}
