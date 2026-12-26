/*
 * src/engine/controllers/index.js — Unified 14-route headless application controller registry.
 * Pure ESM, zero DOM, zero window/localStorage hardcoding; portable across Web shells, L1/L2 UI plugins, and HarmonyOS.
 */
import { createNavigationController } from './navigationController.js';
import { createDraftController } from './draftController.js';
import { createHomeController } from './homeController.js';
import { createOperationController } from './operationController.js';
import { createRecipeController } from './recipeController.js';
import { createGmController } from './gmController.js';
import {
  createInspectController,
  createCodeImageController,
  createQuickConvController,
  createAllOpsController,
  createPluginsController,
  createLocalToolsController,
  createAboutController,
  createImageCanvasCore,
  createHexGridCore,
  createSymbolPadCore,
  createNodeGraphCore,
} from './domainViewsController.js';

export {
  createNavigationController,
  createDraftController,
  createHomeController,
  createOperationController,
  createRecipeController,
  createGmController,
  createInspectController,
  createCodeImageController,
  createQuickConvController,
  createAllOpsController,
  createPluginsController,
  createLocalToolsController,
  createAboutController,
  createImageCanvasCore,
  createHexGridCore,
  createSymbolPadCore,
  createNodeGraphCore,
};

/** Instantiate the complete 14-route headless controller suite on any engine + PlatformAdapter. */
export function createAppControllers({ engine, platform }) {
  const navigation = createNavigationController({ engine, platform });
  const drafts = createDraftController({ engine, platform });
  const home = createHomeController({ engine, platform });
  const op = createOperationController({ engine, platform, drafts });
  const recipe = createRecipeController({ engine, platform });
  const gm = createGmController({ engine, platform });
  const inspect = createInspectController({ engine, platform });
  const codeimg = createCodeImageController({ engine, platform });
  const quickconv = createQuickConvController({ engine, platform });
  const all = createAllOpsController({ engine, platform });
  const plugins = createPluginsController({ engine, platform });
  const tools = createLocalToolsController({ engine, platform });
  const about = createAboutController({ engine, platform });

  return {
    navigation,
    drafts,
    routes: {
      home,
      op,
      recipe,
      nodes: recipe,
      gm,
      audit: gm,
      gmeval: gm,
      inspect,
      codeimg,
      quickconv,
      all,
      plugins,
      tools,
      about,
    },
    tierC: {
      createImageCanvasCore,
      createHexGridCore,
      createSymbolPadCore,
      createNodeGraphCore,
    },
    dispose() {
      navigation.dispose();
      home.dispose();
      op.dispose();
      recipe.dispose();
      gm.dispose();
    },
  };
}
