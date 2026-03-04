import inquirer from 'inquirer';
import { validateUrl, validateHeader } from './validate.js';
import { parseCurl } from './parseCurl.js';

const { default: chalk } = await import('chalk');

export async function promptHttpConfig() {
  const { inputMode } = await inquirer.prompt([
    {
      type: 'list',
      name: 'inputMode',
      message: 'How would you like to configure the request?',
      choices: [
        { name: 'Configure manually  (URL, method, headers, body)', value: 'manual' },
        { name: 'Paste a cURL command', value: 'curl' },
      ],
    },
  ]);

  if (inputMode === 'curl') {
    return promptFromCurl();
  }
  return promptManual();
}

async function promptFromCurl() {
  while (true) {
    const { curlInput } = await inquirer.prompt([
      {
        type: 'editor',
        name: 'curlInput',
        message: 'Paste your cURL command (opens editor):',
        validate: (v) => v.trim() ? true : 'Please enter a cURL command',
      },
    ]);

    let parsed;
    try {
      parsed = parseCurl(curlInput.trim());
    } catch (err) {
      console.log(chalk.red(`\n  Parse error: ${err.message}`));
      const { retry } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'retry',
          message: 'Try again?',
          default: true,
        },
      ]);
      if (retry) continue;
      // Fall back to manual on decline
      console.log(chalk.dim('  Falling back to manual configuration.\n'));
      return promptManual();
    }

    // Show a summary of what was parsed
    console.log(chalk.bold.cyan('\n  Parsed from cURL:'));
    console.log(`  ${chalk.dim('URL')}      ${parsed.url}`);
    console.log(`  ${chalk.dim('Method')}   ${parsed.method}`);

    const headerEntries = Object.entries(parsed.headers);
    if (headerEntries.length > 0) {
      headerEntries.forEach(([k, v], idx) => {
        const label = idx === 0 ? chalk.dim('Headers') : '        ';
        console.log(`  ${label}  ${k}: ${v}`);
      });
    }

    if (parsed.body) {
      const preview = parsed.body.length > 80
        ? parsed.body.slice(0, 80) + chalk.dim('…')
        : parsed.body;
      console.log(`  ${chalk.dim('Body')}     ${preview}`);
    }

    console.log('');

    const { confirmed } = await inquirer.prompt([
      {
        type: 'list',
        name: 'confirmed',
        message: 'Use this configuration?',
        choices: [
          { name: 'Yes, continue', value: 'yes' },
          { name: 'Re-paste cURL', value: 'retry' },
          { name: 'Switch to manual', value: 'manual' },
        ],
      },
    ]);

    if (confirmed === 'yes') return parsed;
    if (confirmed === 'manual') return promptManual();
    // 'retry' loops
  }
}

async function promptManual() {
  const { url, method } = await inquirer.prompt([
    {
      type: 'input',
      name: 'url',
      message: 'Target URL:',
      validate: validateUrl,
      filter: (v) => v.trim(),
    },
    {
      type: 'list',
      name: 'method',
      message: 'HTTP method:',
      choices: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'],
      default: 'GET',
    },
  ]);

  // Collect custom headers
  const headers = {};
  const { addHeaders } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'addHeaders',
      message: 'Add custom headers?',
      default: false,
    },
  ]);

  if (addHeaders) {
    console.log(chalk.dim('  Enter headers one at a time as "Header-Name: value". Leave blank to finish.\n'));
    while (true) {
      const { headerLine } = await inquirer.prompt([
        {
          type: 'input',
          name: 'headerLine',
          message: '  Header:',
          validate: validateHeader,
        },
      ]);
      if (!headerLine.trim()) break;
      const colonIdx = headerLine.indexOf(':');
      const key = headerLine.slice(0, colonIdx).trim();
      const value = headerLine.slice(colonIdx + 1).trim();
      headers[key] = value;
    }
  }

  // Collect body for POST/PUT/PATCH
  let body = null;
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    const { addBody } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'addBody',
        message: 'Add a request body?',
        default: false,
      },
    ]);
    if (addBody) {
      const { rawBody } = await inquirer.prompt([
        {
          type: 'editor',
          name: 'rawBody',
          message: 'Request body (opens editor):',
        },
      ]);
      body = rawBody.trim() || null;
    }
  }

  return { url, method, headers, body };
}
