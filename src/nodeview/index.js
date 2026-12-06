// Node workspace public entry. Loaded only after selecting the node view or its route.
import { enterSurface } from '../ui/expressiveMotion.js';
import { mountNodeView as mountWorkspace } from './workbench.js';
export async function mountNodeView(host, options) {
  const handle = await mountWorkspace(host, options);
  if (handle) enterSurface(handle.root, 0, { duration: 150 });
  return handle;
}
export default mountNodeView;
