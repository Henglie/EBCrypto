/*
 * src/ui-kit/index.js — Standalone Reusable UI Primitives & Motion Kit Barrel.
 *
 * Strictly decoupled from application calculation, headless engine, i18n tables,
 * node-graph views, app themes, and optional font packs:
 *   - ZERO imports from src/core/, src/engine/, src/i18n/, src/nodeview/, or public/
 *   - Safe to import in any browser or headless ESM runtime (zero top-level DOM side effects)
 *   - Pair with src/ui-kit/tokens.css for standalone compact geometry and nonlinear GPU motion
 */

// 1. Analytical Spring Physics Core
export { HLSpring } from "../ui/spring.js";

// 2. Motion Speed & Cadence Preferences
export {
  getMotionSpeed,
  setMotionSpeed,
  initMotionPreferences,
} from "../ui/motionPreferences.js";

// 3. Expressive Surface, Disclosure & Press Feedback Motion
export {
  MOTION,
  motionAllowed,
  initExpressiveMotion,
  finishExpressiveMotion,
  enterSurface,
  exitSurface,
  animateFeedback,
  disclosureTravel,
  setDisclosure,
  setDetailsExpanded,
} from "../ui/expressiveMotion.js";

// 4. Navigation Rail, Disclosure & Page Transitions
export {
  resizeNavigation,
  setNavigationExpanded,
  createPageTransition,
} from "../ui/navigationMotion.js";

// 5. Shared Interactive Controls (Range Sliders, Number Steppers & Spring Segmented Tabs)
export {
  initSharedControls,
  syncRange,
  syncSegmentedControl,
  createNumberStepper,
} from "../ui/sharedControls.js";

// 6. Modal Dialog Lifecycle (Focus Trap, Esc/Backdrop Dismiss, Inert Background)
export {
  attachModalLifecycle,
  closeModalSurface,
  releaseAllModals,
} from "../ui/modalLifecycle.js";

// 7. Portaled Anchored Popup Menus
export { attachAnchoredMenu } from "../ui/anchoredMenu.js";

// 8. Async Control Action Feedback & Live Toasts
export {
  showToast,
  runControlAction,
} from "../ui/controlFeedback.js";

// 9. Responsive Segmented Rail Overflow Menu
export { attachFamilyOverflow } from "../ui/familyOverflow.js";

// 10. Resilient User-Triggered Clipboard Writer
export { writeClipboardText } from "../ui/clipboard.js";

// 11. Parameter Field Accessories (Whitespace Clean, Byte/Bit Metrics, File Drop, Expand)
export {
  attachParameterField,
  cleanParamWhitespace,
  measureParamValueSize,
} from "../ui/parameterField.js";
