// Fixed loopback transport. Tokenizer code and vocabularies stay in local Python.
import { fetchLocalBridge } from './bridgeTransport.js';
const BASE = 'http://127.0.0.1:8181/api/tokenizer/';
export async function tokenizerRequest(action, payload, { signal, timeout = 10000 } = {}) {
  if (!['detect', 'start', 'job', 'cancel'].includes(action)) throw new Error('Invalid tokenizer action');
  const response = await fetchLocalBridge(BASE + action, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
    cache: 'no-store', credentials: 'omit', redirect: 'error' }).catch(error => {
      throw Object.assign(new Error('Local Python bridge unavailable / 本地Python桥未连接，请启动本地版并检测环境'), { code: 'TOKENIZER_BRIDGE', cause: error });
    });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok || result.schema !== 1) throw Object.assign(new Error(result?.error || 'Local tokenizer request failed / 本地分词器请求失败'), { code: result?.code || 'TOKENIZER_BRIDGE' });
  return result;
}
export function detectLocalTokenizers(params = {}, options = {}) {
  return tokenizerRequest('detect', params, { timeout: 90000, ...options });
}
export function cancelLocalTokenizer(jobId) {
  if (typeof jobId !== 'string' || !/^[a-zA-Z0-9-]{16,64}$/.test(jobId)) return Promise.resolve();
  return tokenizerRequest('cancel', { jobId }, { timeout: 5000 }).catch(() => {});
}
export async function runLocalTokenizer(input, params, dir) {
  const jobId = params._localRequestId || crypto.randomUUID();
  const run = { source: params.source || 'huggingface', model: params.model || '', revision: params.revision || '',
    dir, input, special: params.special || 'reject', skipSpecial: params.skipSpecial ?? false,
    errors: params.errors || 'replace', output: params.output || 'ids' };
  let completed = false;
  try {
    await tokenizerRequest('start', { jobId, pythonId: params.pythonId || '', run });
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const { job } = await tokenizerRequest('job', { jobId });
      if (job?.state === 'done') {
        if (job.result?.ok !== true || typeof job.result.output !== 'string') throw Object.assign(new Error('Invalid tokenizer output / 分词器返回了无效结果'), { code: 'TOKENIZER_RESPONSE' });
        completed = true; return job.result.output;
      }
      if (!job || !['running', 'failed', 'cancelled'].includes(job.state)) throw Object.assign(new Error('Invalid tokenizer job state / 分词器任务状态无效'), { code: 'TOKENIZER_RESPONSE' });
      if (job.state === 'failed' || job.state === 'cancelled') {
        completed = true;
        throw Object.assign(new Error(job.result?.error || 'Tokenizer cancelled / 分词器已取消'), { code: job.result?.code || 'TOKENIZER_FAILED' });
      }
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    throw Object.assign(new Error('Tokenizer timed out / 分词器执行超时'), { code: 'TOKENIZER_TIMEOUT' });
  } finally { if (!completed) await cancelLocalTokenizer(jobId); }
}
