// Lightweight entry and extension switch. No canvas, algorithm or graph modules are loaded here.
import { t } from '../i18n/index.js';
import { nodeViewEnabled, setNodeViewEnabled } from '../engine/presentationPreferences.js';
export { nodeViewEnabled, setNodeViewEnabled };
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
  const row = document.createElement('label'); row.className = 'plugin-toggle-row';
  const control = document.createElement('span'); control.className = 'switch';
  const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('role', 'switch'); input.dataset.role = 'node-view-enabled';
  input.checked = nodeViewEnabled(); input.setAttribute('aria-label', t('ui.node.enable'));
  input.addEventListener('change', () => setNodeViewEnabled(input.checked));
  const track = document.createElement('span'); track.className = 'track'; track.setAttribute('aria-hidden', 'true');
  const knob = document.createElement('span'); knob.className = 'knob'; knob.setAttribute('aria-hidden', 'true');
  control.append(input, track, knob);
  const text = document.createElement('span'); text.textContent = t('ui.node.enable');
  row.append(control, text);
  const description = document.createElement('p'); description.textContent = t('ui.node.extensionDescription');
  section.append(title,row,description); return section;
}
