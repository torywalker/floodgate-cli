import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const Table = require('cli-table3');

// chalk v5 is pure ESM
let chalk;
async function getChalk() {
  if (!chalk) {
    const mod = await import('chalk');
    chalk = mod.default;
  }
  return chalk;
}

const TEST_TYPE_LABELS = {
  constant: 'Constant Load',
  ramp: 'Ramp Up/Down',
  spike: 'Spike Test',
  step: 'Step Load',
};

export async function printSummary(config, snapshot) {
  const c = await getChalk();

  console.log('\n' + c.bold.cyan('━'.repeat(60)));
  console.log(c.bold.white('  LOAD TEST COMPLETE'));
  console.log(c.bold.cyan('━'.repeat(60)));

  // Config table
  const configTable = new Table({
    style: { head: [], border: [], compact: true },
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
  });

  configTable.push(
    [c.dim('URL'), config.http.url],
    [c.dim('Method'), config.http.method],
    [c.dim('Test Type'), TEST_TYPE_LABELS[config.testType] ?? config.testType],
    [c.dim('Duration'), `${(snapshot.elapsed).toFixed(1)}s`]
  );

  console.log(configTable.toString());
  console.log(c.bold.cyan('━'.repeat(60)));

  // Results table
  const successRate = snapshot.totalRequests > 0
    ? ((snapshot.successCount / snapshot.totalRequests) * 100).toFixed(1)
    : '0.0';
  const errorRate = snapshot.errorRate.toFixed(1);

  const resultsTable = new Table({
    style: { head: [], border: [], compact: true },
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
  });

  resultsTable.push(
    [c.dim('Total Requests'), snapshot.totalRequests.toLocaleString()],
    [c.dim('Successful'), c.green(`${snapshot.successCount.toLocaleString()} (${successRate}%)`)],
    [c.dim('Failed'), snapshot.errorCount > 0
      ? c.red(`${snapshot.errorCount.toLocaleString()} (${errorRate}%)`)
      : c.green('0')],
    [c.dim('Avg RPS'), (snapshot.totalRequests / Math.max(1, snapshot.elapsed)).toFixed(1)]
  );

  console.log(resultsTable.toString());
  console.log(c.bold.cyan('━'.repeat(60)));

  // Latency table
  const latencyTable = new Table({
    style: { head: [], border: [], compact: true },
    chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
  });

  latencyTable.push(
    [c.dim('Avg Latency'), fmtMs(snapshot.avgLatency)],
    [c.dim('P50 Latency'), fmtMs(snapshot.p50)],
    [c.dim('P90 Latency'), fmtMs(snapshot.p90)],
    [c.dim('P99 Latency'), colorLatency(c, snapshot.p99)],
    [c.dim('Min Latency'), fmtMs(snapshot.minLatency)],
    [c.dim('Max Latency'), fmtMs(snapshot.maxLatency)]
  );

  console.log(latencyTable.toString());

  // Status codes
  const codes = Object.entries(snapshot.statusCodes).sort(([a], [b]) => Number(a) - Number(b));
  if (codes.length > 0) {
    console.log(c.bold.cyan('━'.repeat(60)));
    console.log(c.dim('  Status Codes'));
    const codeTable = new Table({
      style: { head: [], border: [], compact: true },
      chars: { mid: '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    });
    for (const [code, count] of codes) {
      const colored = Number(code) >= 400 ? c.red(code) : Number(code) >= 300 ? c.yellow(code) : c.green(code);
      codeTable.push([colored, count.toLocaleString()]);
    }
    console.log(codeTable.toString());
  }

  console.log(c.bold.cyan('━'.repeat(60)) + '\n');
}

function fmtMs(ms) {
  if (!ms || ms === 0) return '—';
  return `${Math.round(ms)}ms`;
}

function colorLatency(c, ms) {
  const str = fmtMs(ms);
  if (ms > 1000) return c.red(str);
  if (ms > 300) return c.yellow(str);
  return c.green(str);
}
