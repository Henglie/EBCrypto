/*
 * relatedOpsSection.js — Accessible "Related Algorithms" clickable pill strip
 * for the standard workbench UI.
 *
 * Uses native <a href="#/op/..."> links so middle-click, Ctrl/Cmd-click, and
 * right-click "Open in new tab" work natively alongside SPA hash routing.
 */
import { getRelatedOps } from "../engine/domains/registry.js";
import { getOp as defaultGetOp } from "../engine/domains/registry.js";
import { t, getLocale, isCnBaseLocale } from "../i18n/index.js";
import { icon as iconSvg } from "./icons.js";

const STYLE_ID = "related-ops-section-style";

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
.related-ops-section {
  margin-top: 14px;
  padding: 12px 14px;
  background: var(--surface-1);
  border-radius: var(--r-lg);
  min-width: 0;
  max-width: 100%;
}
.related-ops-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  color: var(--on-surface-var);
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: 1.3;
}
.related-ops-head .msym {
  font-size: 18px;
  color: var(--primary);
  flex: none;
}
.related-ops-count {
  margin-inline-start: auto;
  font-size: var(--fs-xs);
  font-weight: 500;
  color: var(--on-surface-var);
  font-variant-numeric: tabular-nums;
}
.related-ops-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.related-op-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  max-width: 100%;
  padding: 5px 12px;
  border-radius: var(--r-full);
  background: var(--surface-2);
  color: var(--on-surface);
  text-decoration: none;
  font-size: var(--fs-sm);
  font-weight: 500;
  line-height: 1.3;
  overflow-wrap: anywhere;
  transition:
    background-color calc(140ms * var(--motion-scale, 1)) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
    color calc(140ms * var(--motion-scale, 1)) var(--tg-ease, cubic-bezier(.22, 1, .36, 1)),
    transform calc(140ms * var(--motion-scale, 1)) var(--tg-ease, cubic-bezier(.22, 1, .36, 1));
}
.related-op-pill:hover {
  background: var(--surface-3);
  color: var(--primary);
}
.related-op-pill:active {
  transform: scale(0.98);
}
.related-op-pill:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.related-op-pill-addon {
  font-size: var(--fs-xs);
  color: var(--on-surface-var);
  opacity: 0.85;
}
html.reduce-motion .related-op-pill:active {
  transform: none;
}
@media (pointer: coarse) {
  .related-op-pill {
    min-height: 38px;
    padding: 6px 14px;
  }
}
`;
  document.head.appendChild(style);
}

function defaultLabel(op) {
  if (!op) return "";
  const key = "op." + op.id + ".name";
  const translated = typeof t === "function" ? t(key) : key;
  if (translated && translated !== key) return translated;
  return op.name || op.id;
}

function headingText(customTitle) {
  if (customTitle) return customTitle;
  const translated = typeof t === "function" ? t("ui.related.title") : "ui.related.title";
  if (translated && translated !== "ui.related.title") return translated;
  const cn = typeof isCnBaseLocale === "function" && typeof getLocale === "function"
    ? isCnBaseLocale(getLocale())
    : true;
  return cn ? "相关算法" : "Related Algorithms";
}

function isPlainLeftClick(event) {
  return (
    event &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

/**
 * Build an accessible "Related Algorithms" section element for `opId`.
 * Returns `null` when no loaded related operations exist.
 */
export function buildRelatedOpsSection(opId, options = {}) {
  if (typeof document === "undefined" || !opId) return null;
  const resolveOp = typeof options.getOp === "function" ? options.getOp : defaultGetOp;
  const isLoaded = typeof options.isLoaded === "function"
    ? options.isLoaded
    : (id) => Boolean(resolveOp(id));
  const limit = Number.isFinite(options.limit) && options.limit > 0 ? Math.floor(options.limit) : 8;
  const ids = getRelatedOps(opId, { limit, isLoaded });
  if (!ids.length) return null;

  ensureStyles();

  const resolveName = typeof options.opName === "function" ? options.opName : defaultLabel;
  const onNavigate = typeof options.onNavigate === "function" ? options.onNavigate : null;
  const headingId = "related-ops-heading-" + String(opId).replace(/[^a-zA-Z0-9_-]/g, "_");

  const section = document.createElement("section");
  section.className = "related-ops-section";
  section.dataset.relatedFor = opId;
  section.setAttribute("aria-labelledby", headingId);

  const head = document.createElement("div");
  head.className = "related-ops-head";

  const glyph = document.createElement("span");
  glyph.className = "msym";
  glyph.setAttribute("aria-hidden", "true");
  glyph.innerHTML = iconSvg("hub") || iconSvg("link") || "";

  const titleEl = document.createElement("span");
  titleEl.id = headingId;
  titleEl.className = "related-ops-title";
  titleEl.textContent = headingText(options.title);

  const countEl = document.createElement("span");
  countEl.className = "related-ops-count";
  countEl.textContent = String(ids.length);

  head.append(glyph, titleEl, countEl);

  const nav = document.createElement("nav");
  nav.className = "related-ops-list";
  nav.setAttribute("aria-labelledby", headingId);

  for (const targetId of ids) {
    const targetOp = resolveOp(targetId);
    if (!targetOp) continue;
    const link = document.createElement("a");
    link.className = "related-op-pill";
    link.href = "#/op/" + encodeURIComponent(targetId);
    link.dataset.relatedOp = targetId;
    const label = resolveName(targetOp);
    link.textContent = label;
    if (targetOp.desc) link.title = targetOp.desc;
    if (onNavigate) {
      link.addEventListener("click", (event) => {
        if (!isPlainLeftClick(event)) return;
        event.preventDefault();
        onNavigate(targetId, event);
      });
    }
    nav.appendChild(link);
  }

  if (!nav.childElementCount) return null;
  section.append(head, nav);
  return section;
}

/**
 * Mount or replace the related algorithms strip inside `host`
 * (inserted right before `.edu-card` / `.edu-slot` when present, otherwise appended).
 */
export function mountRelatedOpsSection(host, opId, options = {}) {
  if (!host || typeof document === "undefined") return null;
  const existing = host.querySelector(":scope > .related-ops-section");
  const next = buildRelatedOpsSection(opId, options);
  if (!next) {
    if (existing) existing.remove();
    return null;
  }
  if (existing) {
    existing.replaceWith(next);
    return next;
  }
  const anchor = host.querySelector(":scope > .edu-card, :scope > .edu-slot");
  if (anchor) host.insertBefore(next, anchor);
  else host.appendChild(next);
  return next;
}
