/* Headless engine domain facade: lazy on-demand core loaders (preserve first-paint budget). */
export const loadSpecialInput = () => import('../../core/specialInput.js');
export const loadFileAnalysis = () => import('../../core/fileAnalysis.js');
export const loadImageAnalysis = () => import('../../core/imageAnalysis.js');
export const loadAudioAnalysis = () => import('../../core/audioAnalysis.js');
export const loadStegoFileScan = () => import('../../core/stegoFileScan.js');
export const loadZstegScan = () => import('../../core/zstegScan.js');
export const loadBase = () => import('../../core/base.js');
export const loadEduContentEn = () => import('../../core/eduContent.en.js');
export const loadCodeImageRecognize = () => import('../../core/codeImageRecognize.js');
export const loadCustomImplSource = () => import('../../core/customImplSource.js');
