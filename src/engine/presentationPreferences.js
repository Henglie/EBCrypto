// Presentation-only preferences shared by both browser shells; no execution filtering.
export const PRESENTATION_CHANGE = 'ebcrypto:presentation-change';
const CTF_KEY = 'ebcrypto-hide-ctf';
const NODE_KEY = 'ebcrypto-node-view-enabled';
export const CTF_HIDDEN_CATEGORIES = Object.freeze(['filefmt', 'image', 'audio', 'forensic', 'stegoFile']);
const hiddenCategories = new Set(CTF_HIDDEN_CATEGORIES);
let hideCtfSession = false, nodesSession = true;
const read = key => { try { return globalThis.localStorage?.getItem(key); } catch { return null; } };
let cachedCtf = null, cachedNodes = null;
globalThis.window?.addEventListener('storage', event => {
  if (event.key === CTF_KEY || event.key === null) cachedCtf = null;
  if (event.key === NODE_KEY || event.key === null) cachedNodes = null;
});
function save(key, value) {
  try { globalThis.localStorage?.setItem(key, value); } catch { /* Session preference remains usable. */ }
  try { globalThis.window?.dispatchEvent(new Event(PRESENTATION_CHANGE)); } catch { /* Headless runtime has no window. */ }
}
export function ctfFeaturesHidden() { if (cachedCtf === null) { const value = read(CTF_KEY); cachedCtf = value == null ? hideCtfSession : value === '1'; } return cachedCtf; }
export function setCtfFeaturesHidden(hidden) { hideCtfSession = !!hidden; cachedCtf = hideCtfSession; save(CTF_KEY, hidden ? '1' : '0'); }
export function categoryVisible(category) { return !ctfFeaturesHidden() || !hiddenCategories.has(typeof category === 'string' ? category : category?.id); }
export function operationVisible(op) { return !!op && categoryVisible(op.cat); }
export function routeVisible(view, op = null) { return !ctfFeaturesHidden() || (view !== 'codeimg' && (view !== 'op' || operationVisible(op))); }
export function nodeViewEnabled() { if (cachedNodes === null) { const value = read(NODE_KEY); cachedNodes = value == null ? nodesSession : !['off', '0'].includes(value); } return cachedNodes; }
export function setNodeViewEnabled(enabled) { nodesSession = !!enabled; cachedNodes = nodesSession; save(NODE_KEY, enabled ? 'on' : 'off'); }
