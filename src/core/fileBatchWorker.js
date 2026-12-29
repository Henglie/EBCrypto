import { executeBatchTask } from './batchTaskExecution.js';
import { taskFailure, normalizeTaskResult } from './batchTaskContract.js';
import { ensureFileBatchOfficial } from './fileBatchOfficial.js';
// This worker is exclusive to one file batch. The CSV worker retains its
// separately reviewed rollout; file batches use their existing per-op contract.
self.onmessage = async ({ data }) => {
  if (data?.type !== 'run') return;
  const { jobId, task, limits, allowOverLimit } = data;
  let result;
  try {
    if (task.opId === '@file-batch-auto') {
      await import('./registerAll.js');
      const { magicDecode } = await import('./magic/magic.js');
      const hits = await magicDecode(String(task.input), { maxDepth: 3 });
      const text = hits?.length ? String(hits[0].result ?? '') : 'No auto hit / 未自动命中';
      const candidates = Array.from(hits || [], hit => ({ text: String(hit.result ?? ''),
        path: Array.from(hit.chain || [], String),
        score: Number.isFinite(hit.score) ? hit.score : null }));
      result = normalizeTaskResult(task, { text, json: { candidates } }, { limits });
    } else {
      await ensureFileBatchOfficial(task.opId);
      result = await executeBatchTask(task, { limits, allowOverLimit, rollout: [task.opId] });
    }
  } catch (error) {
    result = taskFailure(task, error);
  }
  self.postMessage({ type: 'result', jobId, taskId: task.taskId, attempt: task.attempt ?? 1, result });
};
