import { getOp, register, addCategory } from './registry.js';
let ready = null;
/** Reuse the shipped extension's own fixed module list and field patches.
 * No user-controlled module address and no external plugin loading. */
export async function ensureFileBatchOfficial(id) {
  if (!String(id).startsWith('dcode-extras-2026-10/')) return;
  if (!ready) ready = (async () => {
    const { default: setup } = await import('../../addons/dcode-extras-2026-10/index.js');
    await setup({ registerOp(op) { if (!getOp(op.id)) register(op); },
      addCategory, addMessages() {},
      log(message) { if (/failed:/i.test(message)) throw new Error(message); } });
  })().catch(error => { ready = null; throw error; });
  await ready;
}
