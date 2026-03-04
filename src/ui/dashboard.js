import { createRequire } from 'module';
import { DEFAULTS } from '../config/defaults.js';

const require = createRequire(import.meta.url);
const blessed = require('blessed');
const contrib = require('blessed-contrib');

let screen, grid, rpsLine, statsBox, logBox, statusBar;
const rpsData = [];
let testConfig = null;

const TEST_TYPE_LABELS = {
  constant: 'Constant Load',
  ramp: 'Ramp Up/Down',
  spike: 'Spike Test',
  step: 'Step Load',
};

export function initDashboard(config, onStop) {
  testConfig = config;

  screen = blessed.screen({
    smartCSR: true,
    title: 'Load Test Dashboard',
    fullUnicode: true,
  });

  grid = new contrib.grid({ rows: 12, cols: 12, screen });

  // Status bar — row 0
  statusBar = grid.set(0, 0, 1, 12, blessed.box, {
    tags: true,
    style: { bg: 'blue', fg: 'white', bold: true },
  });

  // RPS line chart — rows 1-6, cols 0-7
  rpsLine = grid.set(1, 0, 6, 8, contrib.line, {
    style: { line: 'cyan', text: 'white', baseline: 'black' },
    xLabelPadding: 3,
    xPadding: 5,
    showLegend: true,
    wholeNumbersOnly: true,
    label: ' Requests / Second ',
    border: { type: 'line', fg: 'cyan' },
  });

  // Stats box — rows 1-6, cols 8-11
  statsBox = grid.set(1, 8, 6, 4, blessed.box, {
    label: ' Stats ',
    tags: true,
    border: { type: 'line', fg: 'white' },
    style: { fg: 'white' },
    padding: { left: 1, right: 1 },
  });

  // Log box — rows 7-11, cols 0-11
  logBox = grid.set(7, 0, 5, 12, contrib.log, {
    label: ' Recent Requests (latest at bottom) ',
    tags: true,
    border: { type: 'line', fg: 'white' },
    style: { fg: 'white' },
    scrollable: true,
    alwaysScroll: true,
    scrollbar: { bg: 'blue' },
  });

  // Key bindings
  screen.key(['q', 'C-c'], () => {
    if (onStop) onStop();
  });

  updateStatusBar(0);
  screen.render();
}

function updateStatusBar(elapsedSec) {
  if (!testConfig || !statusBar) return;
  const elapsed = formatDuration(elapsedSec);
  const totalSec = testConfig.testParams.totalDurationMs / 1000;
  const testLabel = TEST_TYPE_LABELS[testConfig.testType] ?? testConfig.testType;
  statusBar.setContent(
    `  {bold}LOAD TEST{/bold}  |  ${testConfig.http.method} ${testConfig.http.url}  |  ${testLabel}  |  Elapsed: ${elapsed} / ${formatDuration(totalSec)}  |  {yellow-fg}[q] Stop{/yellow-fg}`
  );
}

export function updateDashboard(snapshot) {
  if (!screen) return;

  // Update RPS history
  rpsData.push(Math.round(snapshot.liveRps));
  if (rpsData.length > DEFAULTS.rpsChartHistory) rpsData.shift();

  const xLabels = rpsData.map((_, i) => {
    // Each data point is one metrics tick (250ms). Use a space for gaps —
    // blessed-contrib renders empty string as the literal text "null".
    const secs = Math.round(i * (DEFAULTS.metricsIntervalMs / 1000));
    return i % 20 === 0 ? `${secs}s` : ' ';
  });

  rpsLine.setData([
    {
      title: 'RPS',
      x: xLabels,
      y: rpsData,
    },
  ]);

  // Update stats box
  const errColor = snapshot.errorRate > 5 ? '{red-fg}' : snapshot.errorRate > 0 ? '{yellow-fg}' : '{green-fg}';
  const latColor = snapshot.p99 > 1000 ? '{red-fg}' : snapshot.p99 > 300 ? '{yellow-fg}' : '{green-fg}';

  statsBox.setContent(
    [
      `{bold}{cyan-fg}Live RPS:{/cyan-fg}{/bold}  ${snapshot.liveRps}`,
      ``,
      `{bold}Latency:{/bold}`,
      `  P50   ${latColor}${fmtMs(snapshot.p50)}{/}`,
      `  P90   ${fmtMs(snapshot.p90)}`,
      `  P99   ${latColor}${fmtMs(snapshot.p99)}{/}`,
      `  Avg   ${fmtMs(snapshot.avgLatency)}`,
      ``,
      `{bold}Requests:{/bold}`,
      `  Total   ${snapshot.totalRequests.toLocaleString()}`,
      `  OK      {green-fg}${snapshot.successCount.toLocaleString()}{/green-fg}`,
      `  Errors  ${errColor}${snapshot.errorCount.toLocaleString()} (${snapshot.errorRate.toFixed(1)}%){/}`,
      ``,
      `{bold}Status Codes:{/bold}`,
      ...Object.entries(snapshot.statusCodes)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([code, count]) => {
          const color = code >= 400 ? '{red-fg}' : code >= 300 ? '{yellow-fg}' : '{green-fg}';
          return `  ${color}${code}{/}  ${count.toLocaleString()}`;
        }),
    ].join('\n')
  );

  // Update log box with recent requests
  const recent = snapshot.recentRequests.slice(-5);
  for (const req of recent) {
    if (req.status === 'ERR') {
      logBox.log(`{red-fg}ERR{/red-fg}  ${truncate(req.error, 60)}`);
    } else {
      const statusColor = req.status >= 400 ? '{red-fg}' : req.status >= 300 ? '{yellow-fg}' : '{green-fg}';
      logBox.log(`${statusColor}${req.status}{/}  ${fmtMs(req.latency)}`);
    }
  }

  updateStatusBar(snapshot.elapsed);
  screen.render();
}

export function destroyDashboard() {
  if (screen) {
    screen.destroy();
    screen = null;
  }
}

function fmtMs(ms) {
  if (ms == null || ms === 0) return '—';
  return `${Math.round(ms)}ms`;
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function truncate(str, max) {
  if (!str) return '';
  return str.length > max ? str.slice(0, max) + '…' : str;
}
