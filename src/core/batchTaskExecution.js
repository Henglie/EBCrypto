import { getOp } from './registry.js';
import { OP_FILE_MAP } from './lazyTables.generated.js';
import { withLimitContext } from './limitGuard.js';
import { legacyInvocation, inputError } from './inputContract.js';
import { BATCH_TASK_OPS, normalizeTask, normalizeTaskResult, taskLimits } from './batchTaskContract.js';
import { isProtectedSmOp, ensureSmModuleReady } from './smModuleGate.js';
import { ensureFileBatchOfficial } from './fileBatchOfficial.js';

/** Called only by a batch-owned execution host, never the shared workbench worker. */
export async function executeBatchTask(request, options = {}) {
  const rollout = Array.isArray(options.rollout) ? options.rollout : BATCH_TASK_OPS;
  if (!rollout.includes(request?.opId)) throw inputError('TASK_UNSUPPORTED', 'Operation is outside the current batch rollout');
  let op = getOp(request.opId);
  if (!op || op.__stub) {
    if (String(request.opId).startsWith('dcode-extras-2026-10/')) {
      await ensureFileBatchOfficial(request.opId);
      op = getOp(request.opId);
    }
    const file = OP_FILE_MAP[request.opId];
    if ((!op || op.__stub) && !file) throw inputError('TASK_MODULE', 'Missing operation module');
    if (!op || op.__stub) { await import(file); op = getOp(request.opId); }
  }
  if (!op || op.__stub) throw inputError('TASK_MODULE', 'Operation did not register');
  if (isProtectedSmOp(op.id) || isProtectedSmOp(request.opId)) {
    await ensureSmModuleReady();
  }
  const task = normalizeTask(op, request, options), call = legacyInvocation(op, task);
  if (["zipCreate", "zipEntries", "zipExtract"].includes(op.id)) {
    if (task.inputKind === "none") throw inputError("INPUT_MISSING", "Archive operations require an explicit input; a zero-byte file is valid.");
    call.params._batchOutputLimits = taskLimits(options.limits);
  }
  const output = await withLimitContext(call.params, () => op[call.direction].call(op, call.input, call.params));
  return normalizeTaskResult(task, output, options);
}
