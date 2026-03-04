import { workerData, parentPort } from 'worker_threads';
import { performance } from 'perf_hooks';
import pLimit from 'p-limit';
import { createScheduler } from './scheduler.js';
import { createMetrics } from './metrics.js';
import { DEFAULTS } from '../config/defaults.js';

const config = workerData;
const metrics = createMetrics();
const scheduler = createScheduler(config.testType, config.testParams);
const limit = pLimit(config.testParams.maxConcurrency ?? DEFAULTS.maxConcurrency);

const TICK_MS = DEFAULTS.tickIntervalMs;
const TICK_SEC = TICK_MS / 1000;

let fractionalAccum = 0;
const startTime = Date.now();

async function sendRequest() {
  const t0 = performance.now();
  try {
    const fetchOptions = {
      method: config.http.method,
      headers: config.http.headers ?? {},
      signal: AbortSignal.timeout(config.testParams.requestTimeoutMs ?? DEFAULTS.requestTimeoutMs),
    };
    if (config.http.body && !['GET', 'HEAD'].includes(config.http.method)) {
      fetchOptions.body = config.http.body;
    }
    const res = await fetch(config.http.url, fetchOptions);
    // Drain body to free socket
    await res.text();
    metrics.recordSuccess(performance.now() - t0, res.status);
  } catch (err) {
    metrics.recordError(err.message ?? String(err));
  }
}

// Metrics reporting interval — every 250ms
const metricsInterval = setInterval(() => {
  parentPort.postMessage({ type: 'metrics', data: metrics.snapshot() });
}, DEFAULTS.metricsIntervalMs);

// Main tick loop
const tickInterval = setInterval(() => {
  const elapsed = Date.now() - startTime;

  if (elapsed >= config.testParams.totalDurationMs) {
    clearInterval(tickInterval);
    clearInterval(metricsInterval);

    // Wait briefly for in-flight requests to complete, then send final snapshot
    setTimeout(() => {
      parentPort.postMessage({ type: 'done', data: metrics.snapshot() });
    }, 500);
    return;
  }

  const targetRps = scheduler(elapsed);
  fractionalAccum += targetRps * TICK_SEC;
  const toFire = Math.floor(fractionalAccum);
  fractionalAccum -= toFire;

  for (let i = 0; i < toFire; i++) {
    limit(() => sendRequest());
  }
}, TICK_MS);
