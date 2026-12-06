// Lightweight entry and extension switch. No canvas, algorithm or graph modules are loaded here.
import { t } from '../i18n/index.js';
const ENABLED_KEY = 'ebcrypto-node-view-enabled';
export function nodeViewEnabled() { try { return localStorage.getItem(ENABLED_KEY) !== 'off'; } catch { return true; } }
export function setNodeViewEnabled(enabled) { localStorage.setItem(ENABLED_KEY, enabled ? 'on' : 'off'); window.dispatchEvent(new Event('node-view-enabled')); }
function disabledView(host) {
  const message = document.createElement('p'); message.setAttribute('role','status'); message.textContent = t('ui.node.disabled');
  const link = document.createElement('a'); link.href = '#/plugins'; link.textContent = t('ui.node.manage'); message.append(' ',link); host.append(message);
  return { root: message, destroy() { message.remove(); }, disabled: true };
}
export async function mountNodes(host, options = {}) {
  if (!nodeViewEnabled()) return disabledView(host);
  const module = await import('../nodeview/index.js');
  if (options.signal?.aborted) return null;
  return module.mountNodeView(host, options);
}
export async function mountNodeRoute(host, options = {}) {
  if (!nodeViewEnabled()) return disabledView(host);
  const module = await import('../nodeview/route.js');
  if (options.signal?.aborted) return null;
  return module.renderNodeRoute(host, options);
}
export function nodeViewExtensionControl() {
  const section = document.createElement('section'); section.className = 'plugin-sect'; section.dataset.role = 'node-view-extension';
  const title = document.createElement('h3'); title.textContent = t('ui.node.extension');
  const label = document.createElement('label'); label.className = 'plugin-toggle';
  const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = nodeViewEnabled(); checkbox.dataset.role = 'node-view-enabled';
  checkbox.addEventListener('change', () => setNodeViewEnabled(checkbox.checked));
  label.append(checkbox, document.createTextNode(t('ui.node.enable')));
  const description = document.createElement('p'); description.textContent = t('ui.node.extensionDescription');
  section.append(title,label,description); return section;
}
