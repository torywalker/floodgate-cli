import { Worker } from 'worker_threads';

export function startTest(config, onMetrics, onDone, onError) {
  const worker = new Worker(new URL('./runner.js', import.meta.url), {
    workerData: config,
  });

  worker.on('message', (msg) => {
    if (msg.type === 'metrics') onMetrics(msg.data);
    if (msg.type === 'done') {
      onMetrics(msg.data);
      onDone(msg.data);
    }
  });

  worker.on('error', (err) => {
    if (onError) onError(err);
  });

  worker.on('exit', (code) => {
    if (code !== 0 && onError) {
      onError(new Error(`Worker exited with code ${code}`));
    }
  });

  return {
    stop() {
      worker.terminate();
    },
  };
}
