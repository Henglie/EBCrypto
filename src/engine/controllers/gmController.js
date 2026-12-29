/*
 * src/engine/controllers/gmController.js — Headless Routes #5 (#/gm), #6 (#/audit), #7 (#/gmeval) & RSA CTF.
 * Zero DOM; wraps GM compliance sections, SM self-test state machine, RSA CTF workbench & GM/T 0115 scoring.
 */
export const GM_SECTIONS = Object.freeze(['sm', 'asym', 'cert', 'random', 'audit', 'eval', 'docs']);

export function createGmController({ engine, platform }) {
  const listeners = new Set();
  let state = {
    section: 'sm',
    auditTab: 'rsa',
    selfTestStatus: null,
    lastResult: null,
    error: null,
  };

  const emit = () => {
    const snap = getState();
    for (const fn of listeners) fn(snap);
  };

  function getState() {
    return { ...state };
  }

  function setSection(section) {
    state.section = GM_SECTIONS.includes(section) ? section : 'sm';
    emit();
  }

  function setAuditTab(tab) {
    state.auditTab = ['rsa', 'ecc', 'block'].includes(tab) ? tab : 'rsa';
    emit();
  }

  async function runSelfTest() {
    const status = await engine.gm.ensureSmModuleReady();
    const res = { ok: status?.state === 'ready' || Boolean(status?.ok), status };
    state.selfTestStatus = res;
    emit();
    return res;
  }

  async function runRsaAudit(rawText, opts = {}) {
    const res = await engine.executeOp('rsaCtfWorkbench', {
      dir: 'run',
      input: String(rawText || ''),
      params: { ...opts },
    });
    state.lastResult = res;
    emit();
    return res;
  }

  async function runGmEval(input = '', params = {}) {
    const res = await engine.executeOp('gmEvalScoring', {
      dir: 'run',
      input: String(input || ''),
      params,
    });
    state.lastResult = res;
    emit();
    return res;
  }

  return {
    routes: ['gm', 'audit', 'gmeval'],
    sections: GM_SECTIONS,
    getState,
    setSection,
    setAuditTab,
    runSelfTest,
    runRsaAudit,
    runGmEval,
    subscribe(fn) {
      listeners.add(fn);
      fn(getState());
      return () => listeners.delete(fn);
    },
    dispose() {
      listeners.clear();
    },
  };
}
