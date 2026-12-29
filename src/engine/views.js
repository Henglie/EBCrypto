/*
 * src/engine/views.js — Headless domain loaders for all specialized workbench views.
 *
 * Strict contract: ZERO src/ui/*, ZERO src/ui-kit/*, ZERO DOM/font imports.
 * Provides lazy, single-source-of-truth loaders for QuickConv, Universal Inspector,
 * Code Image Viewer, StegSolve, Symbol/Game Editors, Custom Impl Sandbox,
 * Local Tools / Tokenizer, Recipes / RecipeStore, Offline Packs / MCP, EDU Images,
 * and UI-free Node Graph core execution.
 */

export const quickConv = {
  loadProgCalc: () => import("../core/progCalc.js"),
  loadUnitTables: () => import("../core/unitTables.js"),
  loadUnitConv: () => import("../core/unitConv.js"),
  loadMoneyAmount: () => import("../core/moneyAmount.js"),
  loadDateCalc: () => import("../core/dateCalc.js"),
  loadAsmDisasm: () => import("../core/asmDisasm.js"),
  loadAsmAssemble: () => import("../core/asmAssemble.js"),
  loadEncodingLengthHint: () => import("../core/encodingLengthHint.js"),
};

let _pendingInspectFiles = null;
let _pendingStegSolve = null;
let _pendingLovelyPng = null;
let _pendingRsaCtf = null;

export const inspect = {
  loadInvisibles: () => import("../core/invisibles.js"),
  loadHexview: () => import("../core/hexview.js"),
  loadUnicodeNames: () => import("../core/unicodeNames.js"),
  loadConfusables: () => import("../core/confusables.js"),
  loadMiscTriage: () => import("../core/miscTriage.js"),
  setPendingFiles: (files) => {
    _pendingInspectFiles = Array.isArray(files) && files.length ? files : null;
  },
  takePendingFiles: () => {
    const f = _pendingInspectFiles;
    _pendingInspectFiles = null;
    return f;
  },
};

export const codeImg = {
  loadLayout: () => import("../core/codeImageLayout.js"),
  loadModel: () => import("../core/codeImageModel.js"),
  loadRecognize: () => import("../core/codeImageRecognize.js"),
};

export const special = {
  loadStegSolve: () => import("../core/stegSolve.js"),
  loadApngTiming: () => import("../core/apngTiming.js"),
  setPendingStegSolve: (bytes, name) => {
    _pendingStegSolve = bytes ? { bytes, name: String(name || "image.png") } : null;
  },
  takePendingStegSolve: () => {
    const p = _pendingStegSolve;
    _pendingStegSolve = null;
    return p;
  },
  loadLovelyPng: () => import("../core/lovelyPng/index.js"),
  loadLovelyImageEvidence: () => import("../core/lovelyPng/imageEvidence.js"),
  loadMosaicMatching: () => import("../core/lovelyPng/mosaic.js"),
  setPendingLovelyPng: (bytes, name) => {
    _pendingLovelyPng = bytes ? { bytes, name: String(name || "image.png") } : null;
  },
  takePendingLovelyPng: () => {
    const p = _pendingLovelyPng;
    _pendingLovelyPng = null;
    return p;
  },
  loadRsaCtfWorkbench: () => import("../core/rsaCtfWorkbench.js"),
  setPendingRsaCtf: (payload) => {
    _pendingRsaCtf = payload || null;
  },
  takePendingRsaCtf: () => {
    const p = _pendingRsaCtf;
    _pendingRsaCtf = null;
    return p;
  },
  loadCryptoMiscVisual: () => import("../core/cryptoMiscVisual.js"),
  loadBase: () => import("../core/base.js"),
  loadSymbolCatalog: () => import("../core/symbolInputCatalog.js"),
  loadSymbolAdapter: () => import("../core/symbolInputAdapter.js"),
  loadSymbolController: () => import("../core/symbolInputController.js"),
  loadGameContract: () => import("../core/gameInputContract.js"),
  loadGamePuzzles: () => import("../core/gamePuzzleContracts.js"),
  loadRotorContracts: () => import("../core/rotorMachineContracts.js"),
  loadSquareContracts: () => import("../core/squareCipherContracts.js"),
  loadMatrixGraphContracts: () => import("../core/matrixGraphContracts.js"),
  loadPhysicalToolContracts: () => import("../core/physicalToolContracts.js"),
  loadBullsHistory: () => import("../core/bullsCowsHistory.js"),
  loadLocalTokenizer: () => import("../core/localTokenizerClient.js"),
  loadLocalToolCatalog: () => import("../core/localToolCatalog.js"),
  loadExeBridge: () => import("../core/exebridge.js"),
  loadParameterFile: () => import("../core/parameterFile.js"),
  loadCustomImpl: () => import("../core/customImpl.js"),
  loadCustomImplClient: () => import("../core/customImplClient.js"),
  loadCustomImplSource: () => import("../core/customImplSource.js"),
  loadCustomImplStore: () => import("../core/customImplStore.js"),
  loadOpRunClient: () => import("../core/opRunClient.js"),
  loadExhaustiveDecode: () => import("../core/exhaustiveDecode.js"),
  loadAudioPreview: () => import("../core/audioPreview.js"),
  loadCryptoTryAll: () => import("../core/cryptoTryAll.js"),
};

export const recipe = {
  loadEngine: () => import("../core/recipe.js"),
  loadPresets: () => import("../core/recipes.js"),
  loadStep: () => import("../core/recipeStep.js"),
  loadStore: () => import("../core/recipeStore.js"),
  loadHistoryStack: () => import("../core/historyStack.js"),
};

export const extraPlugins = {
  loadHost: () => import("../plugin/pluginHost.js"),
  loadMcpBridge: () => import("../plugin/mcpBridge.js"),
  loadMcpRuntime: () => import("../core/mcpRuntimeClient.js"),
  loadBridgeTransport: () => import("../core/bridgeTransport.js"),
  loadOfflinePacks: () => import("../core/offlinePacks.js"),
};

export const eduAssets = {
  loadEduImages: () => import("../core/edu/eduImages.js"),
  loadEduImagesEn: () => import("../core/edu-en/eduImages.en.js"),
};

/** Strictly UI-free headless Node Graph modules (zero src/ui/* or src/nodeview/ui/*). */
export const headlessNodeview = {
  loadGraphCore: () => import("../nodeview/core/index.js"),
  loadFlowBridge: () => import("../nodeview/flowBridge.js"),
  loadWorkspaceStore: () => import("../nodeview/workspaceStore.js"),
  loadWorkerClient: () => import("../nodeview/workerClient.js"),
};

export const CROSS_LISTED_BY_CAT = Object.freeze({
  crypto: ["gcmForbidden", "pbeAesBrute", "rainbowQuery", "eccSubgroupAttack"],
  crack: ["gcmForbidden", "jwtCrack", "pbeAesBrute", "rainbowQuery"],
  modern: ["jwtCrack"],
});
