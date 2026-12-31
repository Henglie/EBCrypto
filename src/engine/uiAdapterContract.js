/*
 * src/engine/uiAdapterContract.js — Zero-DOM Executable UI Adapter Contract v1.
 *
 * Implements the frozen runtime constants, validators, extension sanitizers,
 * unified boot appearance skeleton generator, and monotonic boot metrics
 * specified by docs/ui-adapter-contract.md and root DESIGN.md (FROZEN 2026-12-25).
 *
 * Strictly zero DOM / window / document / localStorage / UI / font dependencies.
 */

export const CONTRACT_VERSION = 1;

export const UI_ERROR_CODES = Object.freeze({
  CAPABILITY_MISSING: "UI_CAPABILITY_MISSING",
  CONTRACT_VERSION: "UI_CONTRACT_VERSION",
  CANCELLED: "UI_CANCELLED",
  HOST_ERROR: "UI_HOST_ERROR",
});

export function createContractError(code, message, extra = null) {
  const err = new Error(String(message || code));
  err.code = code;
  if (extra && typeof extra === "object") {
    for (const [k, v] of Object.entries(extra)) {
      if (k !== "code" && k !== "message") err[k] = v;
    }
  }
  return err;
}

// Tier A: 23 style-independent standard control roles (data-ui-role="<role>").
export const TIER_A_ROLES = Object.freeze([
  "button",
  "icon-button",
  "toggle",
  "checkbox",
  "segmented",
  "tabs",
  "select",
  "slider",
  "number-input",
  "text-input",
  "text-area",
  "search-box",
  "dialog",
  "drawer",
  "popover-menu",
  "toast",
  "badge",
  "card",
  "disclosure",
  "split-pane",
  "tree-nav",
  "data-table",
  "progress",
]);

// Tier B: degradable rich slots.
export const TIER_B_ROLES = Object.freeze([
  "code-editor",
  "math-view",
  "icon",
]);

// Tier C: domain canvas primitives.
export const TIER_C_ROLES = Object.freeze([
  "image-canvas-viewport",
  "node-graph-canvas",
  "symbol-grid-pad",
  "hex-grid-view",
]);

export const ALL_STANDARD_ROLES = Object.freeze([
  ...TIER_A_ROLES,
  ...TIER_B_ROLES,
  ...TIER_C_ROLES,
]);

const STANDARD_ROLE_SET = new Set(ALL_STANDARD_ROLES);

export const CANVAS_TOKEN_NAMES = Object.freeze([
  "surface",
  "surfaceAlternate",
  "foreground",
  "foregroundMuted",
  "accent",
  "selection",
  "selectionText",
  "border",
  "focus",
  "danger",
  "warning",
  "success",
]);

export const CANVAS_FONT_NAMES = Object.freeze(["body", "code", "symbol"]);

export const CANVAS_MEASURE_NAMES = Object.freeze([
  "borderWidth",
  "focusWidth",
  "gridGap",
  "lineHeight",
]);

// Canonical DESIGN.md (FROZEN 2026-12-25) token role descriptors.
export const DESIGN_TOKEN_ROLES = Object.freeze({
  bg: Object.freeze({ cssVar: "--bg", light: "#faf7f3", dark: "#1e1c1b" }),
  surface: Object.freeze({ cssVar: "--surface", light: "#ffffff", dark: "#272423" }),
  surface1: Object.freeze({ cssVar: "--surface-1", light: "#f6f3f1", dark: "#252220" }),
  fieldFocusBg: Object.freeze({ cssVar: "--field-focus-bg", light: "#f5f1ec", dark: "#2e2a28" }),
  sunken: Object.freeze({ cssVar: "--sunken", light: "#f2eee9", dark: "#181615" }),
  overlay: Object.freeze({ cssVar: "--overlay", light: "#ffffff", dark: "#302c2a" }),
  hover: Object.freeze({ cssVar: "--hover", light: "#eae4dd", dark: "#332f2d" }),
  active: Object.freeze({ cssVar: "--active", light: "#e1dad1", dark: "#3d3936" }),
  accent: Object.freeze({ cssVar: "--accent", light: "#8f3d33", dark: "#f0b3a7" }),
  onAccent: Object.freeze({ cssVar: "--on-accent", light: "#ffffff", dark: "#2b0f0c" }),
  accentSubtle: Object.freeze({ cssVar: "--accent-subtle", light: "#faece8", dark: "#3d211d" }),
  onAccentSubtle: Object.freeze({ cssVar: "--on-accent-subtle", light: "#5a221b", dark: "#ffdad1" }),
  fg: Object.freeze({ cssVar: "--fg", light: "#181613", dark: "#f3f0ed" }),
  fgMuted: Object.freeze({ cssVar: "--fg-muted", light: "#5e5a56", dark: "#c2bdb8" }),
  fgSubtle: Object.freeze({ cssVar: "--fg-subtle", light: "#6b6762", dark: "#a7a29d" }),
  success: Object.freeze({ cssVar: "--success", light: "#237447", dark: "#6ec48e" }),
  warning: Object.freeze({ cssVar: "--warning", light: "#9c580f", dark: "#e8b35d" }),
  danger: Object.freeze({ cssVar: "--danger", light: "#ba332d", dark: "#f28b82" }),
  info: Object.freeze({ cssVar: "--info", light: "#2963a8", dark: "#7bb0f0" }),
  spacing: Object.freeze({
    gapMicro: "4px",
    gapControl: "8px",
    gapGroup: "16px",
    gapSection: "24px",
    padCard: "20px",
  }),
  radii: Object.freeze({
    rSm: "6px",
    rMd: "8px",
    rLg: "12px",
    rXl: "16px",
    rFull: "9999px",
  }),
  density: Object.freeze({
    compact: Object.freeze({ sm: "24px", md: "28px", lg: "32px", tableRow: "30px" }),
    standard: Object.freeze({ sm: "28px", md: "32px", lg: "38px", tableRow: "38px" }),
    comfortable: Object.freeze({ sm: "32px", md: "36px", lg: "42px", tableRow: "44px" }),
  }),
});

const EXT_KEY_RE = /^ext\.([a-z0-9]+(?:-[a-z0-9]+)*)\.([a-zA-Z][a-zA-Z0-9_-]{0,63})$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_STRING_RE = /<script|javascript:|@import|expression\s*\(|\{|\}/i;

export function validateExtensionKey(key) {
  if (typeof key !== "string") return false;
  const match = EXT_KEY_RE.exec(key);
  if (!match) return false;
  const pluginId = match[1];
  const capability = match[2];
  if (FORBIDDEN_KEYS.has(pluginId) || FORBIDDEN_KEYS.has(capability)) return false;
  if (STANDARD_ROLE_SET.has(capability)) return false;
  return true;
}

function sanitizeJsonValue(value, depth, opts) {
  if (depth > opts.maxDepth) return { ok: false };
  if (value === null || typeof value === "boolean") return { ok: true, value };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { ok: false };
    return { ok: true, value };
  }
  if (typeof value === "string") {
    if (value.length > opts.maxStringLen) return { ok: false };
    if (UNSAFE_STRING_RE.test(value)) return { ok: false };
    return { ok: true, value };
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint" || typeof value === "undefined") {
    return { ok: false };
  }
  if (Array.isArray(value)) {
    if (value.length > opts.maxArrayLen) return { ok: false };
    const out = [];
    for (const item of value) {
      const checked = sanitizeJsonValue(item, depth + 1, opts);
      if (!checked.ok) return { ok: false };
      out.push(checked.value);
    }
    return { ok: true, value: out };
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length > opts.maxKeys) return { ok: false };
    const out = {};
    for (const k of keys) {
      if (FORBIDDEN_KEYS.has(k)) return { ok: false };
      const checked = sanitizeJsonValue(value[k], depth + 1, opts);
      if (!checked.ok) return { ok: false };
      out[k] = checked.value;
    }
    return { ok: true, value: out };
  }
  return { ok: false };
}

export function sanitizeExtensions(raw, opts = {}) {
  const limits = {
    maxKeys: Number.isInteger(opts.maxKeys) && opts.maxKeys > 0 ? opts.maxKeys : 32,
    maxDepth: Number.isInteger(opts.maxDepth) && opts.maxDepth >= 0 ? opts.maxDepth : 4,
    maxStringLen: Number.isInteger(opts.maxStringLen) && opts.maxStringLen > 0 ? opts.maxStringLen : 256,
    maxArrayLen: Number.isInteger(opts.maxArrayLen) && opts.maxArrayLen > 0 ? opts.maxArrayLen : 64,
  };
  const clean = {};
  const rejected = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { clean, rejected };
  }
  let accepted = 0;
  for (const key of Object.keys(raw)) {
    if (accepted >= limits.maxKeys) {
      rejected.push({ key, reason: "max-keys" });
      continue;
    }
    if (!validateExtensionKey(key)) {
      rejected.push({ key, reason: "invalid-key" });
      continue;
    }
    const checked = sanitizeJsonValue(raw[key], 0, limits);
    if (!checked.ok) {
      rejected.push({ key, reason: "unsafe-or-unbounded-value" });
      continue;
    }
    clean[key] = checked.value;
    accepted++;
  }
  return { clean, rejected };
}

function assertContractVersion(target, label) {
  if (!target || typeof target !== "object") {
    throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, `${label} must be an object`);
  }
  if (target.contractVersion !== CONTRACT_VERSION) {
    throw createContractError(
      UI_ERROR_CODES.CONTRACT_VERSION,
      `${label} contractVersion mismatch: expected ${CONTRACT_VERSION}, got ${String(target.contractVersion)}`,
      { expectedVersion: CONTRACT_VERSION, actualVersion: target.contractVersion },
    );
  }
}

function assertMethod(obj, path, label) {
  const parts = path.split(".");
  let cur = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== "object") {
      throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, `${label} missing required method "${path}"`, { missing: path });
    }
    cur = cur[part];
  }
  if (typeof cur !== "function") {
    throw createContractError(UI_ERROR_CODES.CAPABILITY_MISSING, `${label} missing required method "${path}"`, { missing: path });
  }
}

const REQUIRED_PLATFORM_METHODS = Object.freeze([
  "storage.read",
  "storage.write",
  "storage.remove",
  "files.open",
  "files.save",
  "clipboard.readText",
  "clipboard.writeText",
  "route.read",
  "route.navigate",
  "route.subscribe",
  "tasks.start",
  "consent.network",
  "consent.mainThread",
  "environment.inspect",
]);

export function validatePlatformAdapter(adapter) {
  assertContractVersion(adapter, "PlatformAdapter");
  for (const methodPath of REQUIRED_PLATFORM_METHODS) {
    assertMethod(adapter, methodPath, "PlatformAdapter");
  }
  return adapter;
}

export function validateUiRendererAdapter(adapter) {
  assertContractVersion(adapter, "UiRendererAdapter");
  if (adapter.level !== "controls" && adapter.level !== "shell") {
    throw createContractError(
      UI_ERROR_CODES.CAPABILITY_MISSING,
      `UiRendererAdapter invalid level: expected "controls" or "shell", got ${String(adapter.level)}`,
      { missing: "level" },
    );
  }
  for (const methodPath of ["mount", "updatePreferences", "dispose"]) {
    assertMethod(adapter, methodPath, "UiRendererAdapter");
  }
  if (adapter.level === "controls") {
    assertMethod(adapter, "createControl", "UiRendererAdapter(controls)");
  } else {
    assertMethod(adapter, "renderView", "UiRendererAdapter(shell)");
  }
  return adapter;
}

// ---- Unified Boot Appearance Protocol (< 2,048 UTF-8 bytes) ----

export const BOOT_APPEARANCE_LIMITS = Object.freeze({
  maxSkeletonBytes: 2047,
  maxPluginIdLen: 64,
  maxLabelCodePoints: 80,
});

export const DEFAULT_BOOT_APPEARANCE_LIGHT = Object.freeze({
  version: 1,
  pluginId: "official-default",
  mode: "light",
  surface: "#faf7f3",
  foreground: "#181613",
  accent: "#8f3d33",
  label: "Loading",
  indicator: "bar",
});

export const DEFAULT_BOOT_APPEARANCE_DARK = Object.freeze({
  version: 1,
  pluginId: "official-default",
  mode: "dark",
  surface: "#1e1c1b",
  foreground: "#f3f0ed",
  accent: "#f0b3a7",
  label: "Loading",
  indicator: "bar",
});

const PLUGIN_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_MODES = new Set(["light", "dark", "system"]);
const VALID_INDICATORS = new Set(["none", "bar", "dots"]);
const UNSAFE_LABEL_RE = /[<>\{\};]|url\s*\(|https?:|data:|javascript:|@import|@font-face/i;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function validateBootAppearance(raw) {
  const reasons = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, reasons: ["appearance-not-object"], appearance: { ...DEFAULT_BOOT_APPEARANCE_LIGHT } };
  }
  const fallback = raw.mode === "dark" ? DEFAULT_BOOT_APPEARANCE_DARK : DEFAULT_BOOT_APPEARANCE_LIGHT;

  if (raw.version !== 1) reasons.push("invalid-version");
  if (typeof raw.pluginId !== "string" || raw.pluginId.length > BOOT_APPEARANCE_LIMITS.maxPluginIdLen || !PLUGIN_ID_RE.test(raw.pluginId)) {
    reasons.push("invalid-plugin-id");
  }
  if (typeof raw.mode !== "string" || !VALID_MODES.has(raw.mode)) reasons.push("invalid-mode");
  for (const field of ["surface", "foreground", "accent"]) {
    if (typeof raw[field] !== "string" || !HEX_COLOR_RE.test(raw[field])) {
      reasons.push(`invalid-${field}`);
    }
  }
  if (typeof raw.label !== "string") {
    reasons.push("invalid-label");
  } else {
    const codePoints = [...raw.label].length;
    if (codePoints > BOOT_APPEARANCE_LIMITS.maxLabelCodePoints || UNSAFE_LABEL_RE.test(raw.label)) {
      reasons.push("unsafe-or-long-label");
    }
  }
  if (typeof raw.indicator !== "string" || !VALID_INDICATORS.has(raw.indicator)) {
    reasons.push("invalid-indicator");
  }

  if (reasons.length > 0) {
    return { ok: false, reasons, appearance: { ...fallback } };
  }

  return {
    ok: true,
    reasons: [],
    appearance: {
      version: 1,
      pluginId: raw.pluginId,
      mode: raw.mode,
      surface: raw.surface.toLowerCase(),
      foreground: raw.foreground.toLowerCase(),
      accent: raw.accent.toLowerCase(),
      label: raw.label,
      indicator: raw.indicator,
    },
  };
}

export function renderUnifiedBootSkeleton(rawAppearance) {
  const { ok, reasons, appearance } = validateBootAppearance(rawAppearance);
  const safeLabel = escapeHtml(appearance.label || "Loading");
  const indicatorHtml = appearance.indicator === "none"
    ? ""
    : appearance.indicator === "dots"
      ? `<div class="eb-bs-dots" aria-hidden="true"><i></i><i></i><i></i></div>`
      : `<div class="eb-bs-bar" aria-hidden="true"><i></i></div>`;
  const indicatorCss = appearance.indicator === "none"
    ? ""
    : appearance.indicator === "dots"
      ? `.eb-bs-dots{display:flex;gap:6px}.eb-bs-dots i{width:6px;height:6px;border-radius:50%;background:${appearance.accent};animation:eb-b 1s ease-in-out infinite}.eb-bs-dots i:nth-child(2){animation-delay:.15s}.eb-bs-dots i:nth-child(3){animation-delay:.3s}@keyframes eb-b{0%,80%,100%{opacity:.35}40%{opacity:1}}`
      : `.eb-bs-bar{width:128px;height:3px;border-radius:9px;overflow:hidden;background:rgba(128,128,128,.22)}.eb-bs-bar i{display:block;width:44%;height:100%;background:${appearance.accent};animation:eb-s 1.2s ease-in-out infinite}@keyframes eb-s{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}`;

  const html = `<div id="eb-boot-skeleton" role="status" aria-live="polite" data-plugin-id="${escapeHtml(appearance.pluginId)}" data-mode="${appearance.mode}"><style>#eb-boot-skeleton{position:fixed;inset:var(--desktop-chrome-h,0px) 0 0 0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:${appearance.surface};color:${appearance.foreground};font:14px/1.5 system-ui,sans-serif}${indicatorCss}html.reduce-motion #eb-boot-skeleton i{animation:none;opacity:.65}</style><span>${safeLabel}</span>${indicatorHtml}</div>`;
  const bytes = new TextEncoder().encode(html).length;
  if (bytes > BOOT_APPEARANCE_LIMITS.maxSkeletonBytes) {
    throw createContractError(
      UI_ERROR_CODES.HOST_ERROR,
      `Unified boot skeleton exceeds 2047 UTF-8 bytes (${bytes})`,
      { bytes },
    );
  }
  return { html, bytes, appearance, valid: ok, reasons };
}

// ---- Monotonic 4-Mark Boot Metrics (Skeleton !== Ready) ----

export const BOOT_MARK_NAMES = Object.freeze([
  "boot:skeleton-painted",
  "boot:renderer-mounted",
  "boot:interactive",
  "boot:first-result",
]);

const BOOT_MARK_SET = new Set(BOOT_MARK_NAMES);

export function createBootMetrics(nowFn) {
  const clock = typeof nowFn === "function"
    ? nowFn
    : () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now());
  const marks = Object.create(null);

  return {
    mark(name) {
      if (!BOOT_MARK_SET.has(name)) {
        throw createContractError(UI_ERROR_CODES.HOST_ERROR, `Unknown boot mark: ${String(name)}`);
      }
      if (marks[name] === undefined) {
        marks[name] = clock();
      }
      return marks[name];
    },
    getMarks() {
      return { ...marks };
    },
    isReady() {
      return marks["boot:interactive"] !== undefined;
    },
    elapsed(fromMark, toMark) {
      if (marks[fromMark] === undefined || marks[toMark] === undefined) return null;
      return Math.max(0, marks[toMark] - marks[fromMark]);
    },
  };
}
