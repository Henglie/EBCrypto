import { createBatchTaskRunner } from './batchTaskRunner.js';
/** File batches retain their established operation scope. Scheduling, hard
 * cancellation, timeouts and result budgets share the CSV task runner. */
export function createFileBatchRunner(options = {}) {
  return createBatchTaskRunner({
    ...options,
    workerFactory: options.workerFactory || (() => {
      if (typeof Worker !== 'function') throw new Error('File batch execution requires a module Worker');
      return new Worker(new URL('./fileBatchWorker.js', import.meta.url), { type: 'module' });
    }),
  });
}
