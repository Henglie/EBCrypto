/*
 * src/engine/controllers/draftController.js — Headless draft controller enforcing secretPolicy & zero-history.
 * Zero DOM; persists exclusively via PlatformAdapter.storage('drafts', ...).
 */
export function createDraftController({ engine, platform }) {
  const { sanitizeDraftRecord, isResultSecretOp, filterParams, policyVersion } = engine.secret;
  const knownKeys = new Set();
  let epoch = 0;

  async function saveDraft(key, record) {
    if (!key || typeof key !== 'string') return { ok: false, reason: 'invalid-key' };
    if (/recent_ops|history/i.test(key)) return { ok: false, reason: 'no-history-redline' };
    const opId = record?.opId || engine.secret.opIdFromDraftId?.(key) || '';
    const op = opId ? engine.getOp(opId) : null;
    if (opId && isResultSecretOp(opId, op)) {
      await platform.storage.remove('drafts', key);
      return { ok: true, stripped: true, reason: 'secret-op' };
    }
    const sensitiveKeys = Array.isArray(op?.params)
      ? op.params.filter((p) => p && p.sensitive && p.key).map((p) => p.key)
      : [];
    const filteredParams = record?.params ? filterParams(opId, record.params, sensitiveKeys).value : undefined;
    const { value: sanitized } = sanitizeDraftRecord({
      id: key,
      ...record,
      params: filteredParams,
      meta: { ...(record?.meta || {}), opId, secretPolicyVersion: policyVersion() },
    });
    if (!sanitized) {
      await platform.storage.remove('drafts', key);
      return { ok: true, stripped: true };
    }
    await platform.storage.write('drafts', key, sanitized);
    knownKeys.add(key);
    return { ok: true, stripped: false, record: sanitized };
  }

  async function loadDraft(key) {
    if (!key || typeof key !== 'string') return null;
    const raw = await platform.storage.read('drafts', key);
    if (!raw || typeof raw !== 'object') return null;
    return sanitizeDraftRecord(raw).value;
  }

  async function clearDraft(key) {
    epoch++;
    if (key) {
      knownKeys.delete(key);
      await platform.storage.remove('drafts', key);
    }
    return { ok: true, epoch };
  }

  async function clearAllDrafts() {
    epoch++;
    const keys = typeof platform.storage.keys === 'function' ? await platform.storage.keys('drafts') : [...knownKeys];
    for (const k of keys) {
      knownKeys.delete(k);
      await platform.storage.remove('drafts', k);
    }
    return { ok: true, cleared: keys.length, epoch };
  }

  return {
    get epoch() { return epoch; },
    policyVersion,
    saveDraft,
    loadDraft,
    clearDraft,
    clearAllDrafts,
  };
}
