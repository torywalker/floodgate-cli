#!/usr/bin/env node
import { promptMainMenu } from './prompts/mainMenu.js';
import { promptHttpConfig } from './prompts/httpConfig.js';
import { promptTestConfig } from './prompts/testConfig.js';
import { startTest } from './engine/worker-bridge.js';
import { initDashboard, updateDashboard, destroyDashboard } from './ui/dashboard.js';
import { printSummary } from './ui/summary.js';

// chalk v5 ESM
const { default: chalk } = await import('chalk');

function printBanner() {
  console.log(chalk.bold.cyan('\n███████╗██╗      ██████╗  ██████╗ ██████╗  ██████╗  █████╗ ████████╗███████╗'));
  console.log(chalk.bold.cyan('██╔════╝██║     ██╔═══██╗██╔═══██╗██╔══██╗██╔════╝ ██╔══██╗╚══██╔══╝██╔════╝'));
  console.log(chalk.bold.cyan('█████╗  ██║     ██║   ██║██║   ██║██║  ██║██║  ███╗███████║   ██║   █████╗  '));
  console.log(chalk.bold.cyan('██╔══╝  ██║     ██║   ██║██║   ██║██║  ██║██║   ██║██╔══██║   ██║   ██╔══╝  '));
  console.log(chalk.bold.cyan('██║     ███████╗╚██████╔╝╚██████╔╝██████╔╝╚██████╔╝██║  ██║   ██║   ███████╗'));
  console.log(chalk.bold.cyan('╚═╝     ╚══════╝ ╚═════╝  ╚═════╝ ╚═════╝  ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝'));
  console.log(chalk.dim('                           Interactive CLI Load Tester\n'));
}

async function main() {
  printBanner();

  // Collect configuration via interactive prompts
  const testType = await promptMainMenu();
  const http = await promptHttpConfig();
  const testParams = await promptTestConfig(testType);

  const config = { testType, http, testParams };

  console.log(chalk.dim('\n  Starting test...\n'));

  let worker;

  // Initialize the live dashboard
  initDashboard(config, () => {
    // User pressed q or Ctrl+C
    if (worker) worker.stop();
    destroyDashboard();
    process.exit(0);
  });

  // Start the test
  worker = startTest(
    config,
    (snapshot) => {
      updateDashboard(snapshot);
    },
    async (finalSnapshot) => {
      // Test completed naturally
      destroyDashboard();
      await printSummary(config, finalSnapshot);
    },
    (err) => {
      destroyDashboard();
      console.error(chalk.red('\nWorker error: ' + err.message));
      process.exit(1);
    }
  );
}

main().catch((err) => {
  console.error(chalk.red('\nFatal error: ' + err.message));
  process.exit(1);
});
