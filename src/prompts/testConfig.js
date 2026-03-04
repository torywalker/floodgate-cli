import inquirer from 'inquirer';
import { validatePositiveInt, validatePositiveNumber } from './validate.js';
import { DEFAULTS } from '../config/defaults.js';

export async function promptTestConfig(testType) {
  switch (testType) {
    case 'constant':
      return promptConstant();
    case 'ramp':
      return promptRamp();
    case 'spike':
      return promptSpike();
    case 'step':
      return promptStep();
    default:
      throw new Error(`Unknown test type: ${testType}`);
  }
}

async function promptConstant() {
  const answers = await inquirer.prompt([
    {
      type: 'number',
      name: 'targetRps',
      message: 'Target requests per second (RPS):',
      default: 10,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'durationSec',
      message: 'Test duration (seconds):',
      default: 30,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'maxConcurrency',
      message: 'Max concurrent requests:',
      default: DEFAULTS.maxConcurrency,
      validate: validatePositiveInt,
    },
  ]);
  return { ...answers, totalDurationMs: answers.durationSec * 1000 };
}

async function promptRamp() {
  const answers = await inquirer.prompt([
    {
      type: 'number',
      name: 'peakRps',
      message: 'Peak RPS at the top of the ramp:',
      default: 50,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'rampUpSec',
      message: 'Ramp-up duration (seconds):',
      default: 15,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'holdSec',
      message: 'Hold at peak duration (seconds):',
      default: 30,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'rampDownSec',
      message: 'Ramp-down duration (seconds):',
      default: 15,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'maxConcurrency',
      message: 'Max concurrent requests:',
      default: DEFAULTS.maxConcurrency,
      validate: validatePositiveInt,
    },
  ]);
  const totalDurationMs = (answers.rampUpSec + answers.holdSec + answers.rampDownSec) * 1000;
  return { ...answers, totalDurationMs };
}

async function promptSpike() {
  const answers = await inquirer.prompt([
    {
      type: 'number',
      name: 'baselineRps',
      message: 'Baseline RPS (before and after spike):',
      default: 10,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'spikeRps',
      message: 'Spike RPS (peak during burst):',
      default: 100,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'warmupSec',
      message: 'Baseline warm-up duration before spike (seconds):',
      default: 10,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'spikeSec',
      message: 'Spike duration (seconds):',
      default: 5,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'recoverySec',
      message: 'Recovery duration after spike (seconds):',
      default: 10,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'maxConcurrency',
      message: 'Max concurrent requests:',
      default: DEFAULTS.maxConcurrency,
      validate: validatePositiveInt,
    },
  ]);
  const totalDurationMs = (answers.warmupSec + answers.spikeSec + answers.recoverySec) * 1000;
  return { ...answers, totalDurationMs };
}

async function promptStep() {
  const answers = await inquirer.prompt([
    {
      type: 'number',
      name: 'startRps',
      message: 'Starting RPS:',
      default: 10,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'rpsIncrement',
      message: 'RPS increase per step:',
      default: 10,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'maxRps',
      message: 'Maximum RPS ceiling:',
      default: 100,
      validate: validatePositiveNumber,
    },
    {
      type: 'number',
      name: 'stepHoldSec',
      message: 'Hold time per step (seconds):',
      default: 10,
      validate: validatePositiveInt,
    },
    {
      type: 'number',
      name: 'maxConcurrency',
      message: 'Max concurrent requests:',
      default: DEFAULTS.maxConcurrency,
      validate: validatePositiveInt,
    },
  ]);
  const steps = Math.ceil((answers.maxRps - answers.startRps) / answers.rpsIncrement) + 1;
  const totalDurationMs = steps * answers.stepHoldSec * 1000;
  return { ...answers, totalDurationMs };
}
