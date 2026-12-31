import { uiServices } from "../engine/uiServices.js";
import { icon as iconSvg } from "./icons.js";
import { attachModalLifecycle, closeModalSurface } from "./modalLifecycle.js";

const STYLE_ID = "ebctf-net-consent-styles";

export const NETWORK_CONSENT_TEXT = Object.freeze({
  title: ["联网请求确认", "Network Request Confirmation"],
  lead: [
    "本工具默认纯前端离线运行，以下操作将向外部网络端点发送请求。请核对目标地址、外发内容与隐私风险后再决定是否放行。",
    "EBCrypto operates offline by default. This action requests an external network connection. Review the target endpoint, outbound payload, and privacy risk before proceeding.",
  ],
  targetLabel: ["目标地址", "Target URL"],
  methodLabel: ["请求方法", "HTTP Method"],
  purposeLabel: ["请求用途", "Purpose"],
  purposeDefault: ["执行用户显式触发的在线查询或校验", "Execute user-requested online lookup or verification"],
  payloadLabel: ["外发数据摘要", "Outbound Payload Summary"],
  payloadNone: ["无请求体（仅请求头及目标 URL 查询参数）", "No request body (URL and standard headers only)"],
  riskLabel: ["隐私与安全提示", "Privacy & Security Risk"],
  riskDefault: [
    "发送请求将向目标服务器暴露您的公网 IP、请求时间及上述摘要参数。未点击同意前不会发送任何数据包。",
    "Proceeding exposes your IP address, timestamp, and the summarized parameters to the remote server. Zero packets are sent unless you explicitly confirm.",
  ],
  cancel: ["取消（保持离线）", "Cancel (Stay Offline)"],
  confirm: ["确认并发送请求", "Allow & Send Request"],
  closeAria: ["关闭确认窗口", "Close confirmation dialog"],
});

function isZhLocale() {
  try {
    if (typeof window !== "undefined" && typeof uiServices.isCnBase === "function") {
      return !!uiServices.isCnBase();
    }
    const lang = typeof document !== "undefined" ? (document.documentElement.getAttribute("lang") || "") : "";
    if (lang) return /^(zh|bo|ug|za|mn)/i.test(lang);
  } catch { /* ignore */ }
  return true;
}

function tr(key, ...args) {
  const fullKey = `ui.netConsent.${key}`;
  try {
    if (typeof window !== "undefined" && typeof uiServices.t === "function") {
      const val = uiServices.t(fullKey, ...args);
      if (val && val !== fullKey) return val;
    }
  } catch { /* fallback below */ }
  const pair = NETWORK_CONSENT_TEXT[key];
  const tpl = pair ? (isZhLocale() ? pair[0] : pair[1]) : fullKey;
  return String(tpl).replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] == null ? m : String(args[Number(i)])));
}

function ensureStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
.net-consent-overlay {
  position: fixed;
  inset: var(--desktop-chrome-h, 0px) 0 0 0;
  z-index: 420;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--sp-4, 16px);
  background: rgba(16, 12, 12, 0.58);
}
.net-consent-dialog {
  width: min(560px, 100%);
  max-height: min(calc(88dvh - var(--desktop-chrome-h, 0px)), 720px);
  display: flex;
  flex-direction: column;
  gap: var(--sp-3, 12px);
  padding: var(--sp-5, 20px);
  background: var(--surface-1, #1e1818);
  color: var(--on-surface, #f2e8e6);
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.14));
  border-radius: var(--r-xl, 24px);
  box-shadow: var(--el-3, 0 18px 42px rgba(0, 0, 0, 0.42));
  overflow: auto;
  box-sizing: border-box;
}
.net-consent-head {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-3, 12px);
}
.net-consent-badge-ico {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: var(--r-md, 12px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--primary-container, rgba(168, 68, 56, 0.22));
  color: var(--on-primary-container, #ffd9d2);
}
.net-consent-badge-ico .ico {
  width: 22px;
  height: 22px;
}
.net-consent-head-text {
  flex: 1;
  min-width: 0;
}
.net-consent-title {
  margin: 0;
  font-size: var(--fs-lg, 18px);
  font-weight: 600;
  line-height: 1.35;
  color: var(--on-surface, inherit);
}
.net-consent-lead {
  margin: 4px 0 0;
  font-size: var(--fs-sm, 13px);
  line-height: 1.5;
  color: var(--on-surface-var, rgba(255, 255, 255, 0.72));
}
.net-consent-close {
  flex: none;
  width: 36px;
  height: 36px;
  min-width: 36px;
  min-height: 36px;
  border: 0;
  border-radius: var(--r-full, 999px);
  background: transparent;
  color: var(--on-surface-var, inherit);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.net-consent-close:hover { background: var(--surface-hi, rgba(255, 255, 255, 0.08)); color: var(--on-surface, inherit); }
.net-consent-close:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
.net-consent-details {
  display: grid;
  gap: var(--sp-2, 8px);
  margin: 0;
  padding: var(--sp-3, 12px);
  background: var(--surface-2, rgba(255, 255, 255, 0.04));
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.1));
  border-radius: var(--r-lg, 16px);
}
.net-consent-row {
  display: grid;
  gap: 4px;
}
.net-consent-row dt {
  font-size: var(--fs-xs, 12px);
  font-weight: 600;
  color: var(--on-surface-var, rgba(255, 255, 255, 0.7));
}
.net-consent-row dd {
  margin: 0;
  font-size: var(--fs-sm, 13px);
  line-height: 1.45;
  color: var(--on-surface, inherit);
  overflow-wrap: anywhere;
}
.net-consent-url-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}
.net-consent-method {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--r-full, 999px);
  background: var(--primary-container, rgba(168, 68, 56, 0.2));
  color: var(--on-primary-container, #ffd9d2);
  font-family: var(--mono, monospace);
  font-size: var(--fs-xs, 12px);
  font-weight: 700;
  letter-spacing: 0.03em;
}
.net-consent-code {
  font-family: var(--mono, monospace);
  font-size: var(--fs-sm, 13px);
  word-break: break-all;
  white-space: pre-wrap;
  background: var(--surface-3, rgba(0, 0, 0, 0.22));
  padding: 6px 10px;
  border-radius: var(--r-sm, 8px);
  display: block;
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--outline-var, rgba(255, 255, 255, 0.08));
}
.net-consent-risk {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2, 8px);
  padding: var(--sp-3, 12px);
  border-radius: var(--r-md, 12px);
  background: color-mix(in srgb, var(--error, #e05d4e) 12%, var(--surface-2, transparent));
  border: 1px solid color-mix(in srgb, var(--error, #e05d4e) 38%, transparent);
  color: var(--on-surface, inherit);
  font-size: var(--fs-sm, 13px);
  line-height: 1.5;
}
.net-consent-risk-ico {
  flex: none;
  color: var(--error, #e05d4e);
  display: inline-flex;
  margin-top: 2px;
}
.net-consent-risk-ico .ico { width: 18px; height: 18px; }
.net-consent-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--sp-2, 8px);
  margin-top: var(--sp-1, 4px);
}
.net-consent-btn {
  min-height: 44px;
  padding: 0 var(--sp-4, 16px);
  border-radius: var(--r-full, 999px);
  font: inherit;
  font-size: var(--fs-sm, 14px);
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: background var(--dur-short, 140ms) var(--ease, ease), border-color var(--dur-short, 140ms) var(--ease, ease);
}
.net-consent-btn-cancel {
  background: var(--surface-2, transparent);
  color: var(--on-surface, inherit);
  border: 1px solid var(--outline, rgba(255, 255, 255, 0.28));
}
.net-consent-btn-cancel:hover { background: var(--surface-hi, rgba(255, 255, 255, 0.08)); }
.net-consent-btn-confirm {
  background: var(--primary, #8f3d33);
  color: var(--on-primary, #ffffff);
  border: 1px solid transparent;
}
.net-consent-btn-confirm:hover {
  background: color-mix(in srgb, var(--primary, #8f3d33) 88%, #ffffff 12%);
}
.net-consent-btn:focus-visible { outline: 2px solid var(--primary, #a84438); outline-offset: 2px; }
html.reduce-motion .net-consent-btn { transition: none; }
@media (max-width: 480px) {
  .net-consent-dialog { padding: var(--sp-4, 16px); border-radius: var(--r-lg, 16px); }
  .net-consent-actions { flex-direction: column-reverse; align-items: stretch; }
  .net-consent-btn { width: 100%; }
}
`;
  document.head.append(style);
}

/** Validate target HTTP(S) URL cleanly without issuing any request. */
export function normalizeConsentUrl(rawUrl) {
  const s = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!s) return null;
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Pure user-consent confirmation modal for outbound HTTP(S) operations.
 * Never issues any network request itself; resolves `true` strictly on explicit user confirm click.
 * Fails closed (`false`) on empty/non-HTTP(S) URL, missing DOM, Cancel, Escape, guarded backdrop click, or route change.
 *
 * @param {object} opts
 * @param {string} opts.url - Target URL to display in full.
 * @param {string} [opts.method="GET"] - HTTP method label.
 * @param {string} [opts.payloadSummary=""] - Brief human-readable summary of outbound payload.
 * @param {string} [opts.purpose=""] - Why this outbound call is needed.
 * @param {string} [opts.riskNote=""] - Explicit privacy/leakage note shown to user.
 * @param {HTMLElement|null} [opts.triggerEl=null] - Focus restoration target when modal closes.
 * @param {string} [opts.confirmLabel] - Override confirm button text.
 * @param {string} [opts.cancelLabel] - Override cancel button text.
 * @returns {Promise<boolean>}
 */
export function requestNetworkConsent(opts = {}) {
  const validUrl = normalizeConsentUrl(opts?.url);
  if (!validUrl || typeof document === "undefined" || !document.body) {
    return Promise.resolve(false);
  }
  ensureStyles();

  const method = String(opts.method || "GET").trim().toUpperCase().replace(/[^A-Z]/g, "") || "GET";
  const purpose = String(opts.purpose || "").trim() || tr("purposeDefault");
  const payloadSummary = String(opts.payloadSummary || "").trim() || tr("payloadNone");
  const riskNote = String(opts.riskNote || "").trim() || tr("riskDefault");
  const cancelText = String(opts.cancelLabel || "").trim() || tr("cancel");
  const confirmText = String(opts.confirmLabel || "").trim() || tr("confirm");
  const restoreFocusTo = opts.triggerEl && opts.triggerEl.isConnected
    ? opts.triggerEl
    : (document.activeElement && document.activeElement.isConnected ? document.activeElement : null);

  return new Promise((resolve) => {
    const uid = Math.random().toString(36).slice(2, 8);
    const titleId = `net-consent-title-${uid}`;
    const descId = `net-consent-risk-${uid}`;

    const overlay = document.createElement("div");
    overlay.className = "net-consent-overlay";

    const dialog = document.createElement("div");
    dialog.className = "net-consent-dialog";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", titleId);
    dialog.setAttribute("aria-describedby", descId);

    const badge = document.createElement("span");
    badge.className = "net-consent-badge-ico";
    badge.setAttribute("aria-hidden", "true");
    badge.innerHTML = iconSvg("warning");

    const titleEl = document.createElement("h2");
    titleEl.id = titleId;
    titleEl.className = "net-consent-title";
    titleEl.textContent = tr("title");

    const leadEl = document.createElement("p");
    leadEl.className = "net-consent-lead";
    leadEl.textContent = tr("lead");

    const headText = document.createElement("div");
    headText.className = "net-consent-head-text";
    headText.append(titleEl, leadEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "net-consent-close";
    closeBtn.title = tr("closeAria");
    closeBtn.setAttribute("aria-label", tr("closeAria"));
    closeBtn.innerHTML = iconSvg("close");

    const head = document.createElement("div");
    head.className = "net-consent-head";
    head.append(badge, headText, closeBtn);

    const dl = document.createElement("dl");
    dl.className = "net-consent-details";

    const addRow = (dtText, ddChild) => {
      const row = document.createElement("div");
      row.className = "net-consent-row";
      const dt = document.createElement("dt");
      dt.textContent = dtText;
      const dd = document.createElement("dd");
      if (typeof ddChild === "string") dd.textContent = ddChild;
      else dd.append(ddChild);
      row.append(dt, dd);
      dl.append(row);
    };

    const urlWrap = document.createElement("div");
    urlWrap.className = "net-consent-url-wrap";
    const methodBadge = document.createElement("span");
    methodBadge.className = "net-consent-method";
    methodBadge.textContent = method;
    const urlCode = document.createElement("code");
    urlCode.className = "net-consent-code";
    urlCode.textContent = validUrl;
    urlWrap.append(methodBadge, urlCode);
    addRow(tr("targetLabel"), urlWrap);

    addRow(tr("purposeLabel"), purpose);

    const payloadCode = document.createElement("code");
    payloadCode.className = "net-consent-code";
    payloadCode.textContent = payloadSummary;
    addRow(tr("payloadLabel"), payloadCode);

    const riskBox = document.createElement("div");
    riskBox.id = descId;
    riskBox.className = "net-consent-risk";
    const riskIcon = document.createElement("span");
    riskIcon.className = "net-consent-risk-ico";
    riskIcon.setAttribute("aria-hidden", "true");
    riskIcon.innerHTML = iconSvg("info");
    const riskBody = document.createElement("span");
    riskBody.textContent = riskNote;
    riskBox.append(riskIcon, riskBody);

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "net-consent-btn net-consent-btn-cancel";
    cancelBtn.dataset.consentDecision = "cancel";
    cancelBtn.textContent = cancelText;

    const confirmBtn = document.createElement("button");
    confirmBtn.type = "button";
    confirmBtn.className = "net-consent-btn net-consent-btn-confirm";
    confirmBtn.dataset.consentDecision = "allow";
    confirmBtn.textContent = confirmText;

    const actions = document.createElement("div");
    actions.className = "net-consent-actions";
    actions.append(cancelBtn, confirmBtn);

    dialog.append(head, dl, riskBox, actions);
    overlay.append(dialog);
    document.body.append(overlay);

    let settled = false;
    const onHash = () => finish(false);
    const finish = (allowed) => {
      if (settled) return;
      settled = true;
      if (typeof window !== "undefined") window.removeEventListener("hashchange", onHash);
      closeModalSurface(overlay, () => {
        overlay.remove();
        resolve(!!allowed);
      });
    };

    if (typeof window !== "undefined") window.addEventListener("hashchange", onHash);
    cancelBtn.addEventListener("click", () => finish(false));
    closeBtn.addEventListener("click", () => finish(false));
    confirmBtn.addEventListener("click", () => finish(true));

    // Safe default: focus rests on Cancel; Escape and guarded backdrop resolve false.
    attachModalLifecycle(overlay, {
      dialog,
      onClose: () => finish(false),
      initialFocus: cancelBtn,
      restoreFocusTo,
      closeOnBackdrop: "guarded",
      closeOnEscape: true,
      trapFocus: true,
    });
  });
}
