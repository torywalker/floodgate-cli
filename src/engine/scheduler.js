/**
 * Creates a scheduler that returns the target RPS for a given elapsed time.
 * All durations are in milliseconds internally.
 */
export function createScheduler(testType, params) {
  switch (testType) {
    case 'constant':
      return createConstantScheduler(params);
    case 'ramp':
      return createRampScheduler(params);
    case 'spike':
      return createSpikeScheduler(params);
    case 'step':
      return createStepScheduler(params);
    default:
      throw new Error(`Unknown test type: ${testType}`);
  }
}

function createConstantScheduler({ targetRps }) {
  return (_elapsedMs) => targetRps;
}

function createRampScheduler({ peakRps, rampUpSec, holdSec, rampDownSec }) {
  const rampUpMs = rampUpSec * 1000;
  const holdMs = holdSec * 1000;
  const rampDownMs = rampDownSec * 1000;

  return (elapsedMs) => {
    if (elapsedMs <= rampUpMs) {
      // Linear ramp up from 0 to peakRps
      return (elapsedMs / rampUpMs) * peakRps;
    }
    const afterRampUp = elapsedMs - rampUpMs;
    if (afterRampUp <= holdMs) {
      return peakRps;
    }
    const afterHold = afterRampUp - holdMs;
    if (afterHold <= rampDownMs) {
      // Linear ramp down from peakRps to 0
      return Math.max(0, peakRps * (1 - afterHold / rampDownMs));
    }
    return 0;
  };
}

function createSpikeScheduler({ baselineRps, spikeRps, warmupSec, spikeSec, recoverySec }) {
  const warmupMs = warmupSec * 1000;
  const spikeMs = spikeSec * 1000;
  const recoveryMs = recoverySec * 1000;

  return (elapsedMs) => {
    if (elapsedMs <= warmupMs) return baselineRps;
    const afterWarmup = elapsedMs - warmupMs;
    if (afterWarmup <= spikeMs) return spikeRps;
    const afterSpike = afterWarmup - spikeMs;
    if (afterSpike <= recoveryMs) return baselineRps;
    return baselineRps;
  };
}

function createStepScheduler({ startRps, rpsIncrement, maxRps, stepHoldSec }) {
  const stepHoldMs = stepHoldSec * 1000;

  return (elapsedMs) => {
    const stepIndex = Math.floor(elapsedMs / stepHoldMs);
    return Math.min(startRps + stepIndex * rpsIncrement, maxRps);
  };
}
