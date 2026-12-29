/*
 * gmComplianceView.js — 国密与合规综合工作台视图。
 *
 * 七个协作分区（路由 ?section=sm|asym|cert|random|audit|eval|docs）：
 *   1. sm     — 国密算法一站式工作台（SM2 曲线/证书提公钥/Ze/签验/协同/加解密/密钥协商、SM3/SM4+逐轮追踪/ZUC、SM9）
 *   2. asym   — 通用非对称与合规工具（RSA 含 SM3withRSA + 证书提公钥、ECDSA/ECDH/Ed25519/Ed448/DSA、经典 DH、密钥与点算、填充/哈希猜测）
 *   3. cert   — 证书、签章与 CMS 合规中心（OFD/PDF 电子签章验章、证书合规与 OCSP/CRL 撤销核验含联网确认门禁、离线发证换钥、CMS 与 RFC 3161）
 *   4. random — 随机检测与模块自检（GM/T 0005 大文件分片窗口采样 + 15 项二元检测、GM/T 0028 模块状态与 SHA-256/KAT 自检）
 *   5. audit  — 密码弱点智能诊断（复用 cryptoAuditView）
 *   6. eval   — 密评量化评估（复用 gmEvalView GB/T 39786 / GM/T 0115）
 *   7. docs   — 国密专题离线科普（直接读取离线 getEdu + KaTeX 公式排版）
 *
 * 严格红线：
 *   - 零外发（仅在线 OCSP 触发需经 requestNetworkConsent 弹窗同意，取消则零网络请求）
 *   - 不含抓包/网络协议分析器/Sniffer
 *   - 零玻璃态、零彩色 Emoji（仅 Monochrome SVG icons）
 */

import { getOp } from "../engine/domains/registry.js";
import { ensureOp } from "../engine/domains/registry.js";
import {
  isProtectedSmOp,
  ensureSmModuleReady,
  getSmModuleStatus,
} from "../engine/domains/registry.js";
import { eduContentReady, getEduSync } from "../engine/domains/edu.js";
import { b64ToBytes, bytesToB64, bytesToHex, hexToBytes } from "../engine/domains/io.js";
import { CURVE as SM2_CURVE, sm2Sign, sm2Encrypt } from "../engine/domains/gm.js";
import { sm3Bytes } from "../engine/domains/gm.js";
import { checkCertRevocation, formatRevocationReport } from "../engine/domains/gm.js";
import { DH_GROUPS } from "../engine/domains/gm.js";
import { ASN1_SAMPLE_DER } from "../engine/domains/gm.js";
import {
  GM_STANDARD_VECTORS,
  GM_TOPIC_GUIDES,
  GM_CHAPTER_GROUPS,
  GM_STANDARD_CHAPTERS,
  getChaptersForTopic,
  getChaptersByGroup,
  extractPublicKeyFromCert,
  rsaSm3Sign,
  rsaSm3Verify,
  SM3_DIGEST_INFO_OIDS,
} from "../engine/domains/gm.js";
import { icon as iconSvg } from "./icons.js";
import { enterSurface, animateFeedback, setDisclosure } from "./expressiveMotion.js";
import { showToast } from "./controlFeedback.js";
import { writeClipboardText } from "./clipboard.js";
import { downloadBytes, fmtByteSize } from "./download.js";
import { requestNetworkConsent } from "./networkConsentModal.js";
import { openCipherTraceDrawer } from "./cipherTraceDrawer.js";
import { renderMathIn } from "./katexLoader.js";
import { attachTextContextMenu } from "./textContextMenu.js";
import { createNumberStepper } from "./sharedControls.js";
import { getLocale, onLocaleChange } from "../i18n/index.js";

const STYLE_LINK_ATTR = "data-gmhub-style";
const TE = new TextEncoder();
const TD_UTF8 = new TextDecoder("utf-8", { fatal: false });

const SECTION_IDS = ["sm", "asym", "cert", "random", "audit", "eval", "docs"];

const I18N_DICT = {
  title: ["国密与合规", "GM Compliance Hub"],
  tabSm: ["商密算法", "SM Core"],
  tabAsym: ["非对称工具", "Asymmetric"],
  tabCert: ["证书签章", "Cert & Seal"],
  tabRandom: ["随机自检", "RNG & Test"],
  tabAudit: ["弱点诊断", "Audit"],
  tabEval: ["密评评估", "GM Eval"],
  tabDocs: ["国密科普", "GM Docs"],
  statusReady: ["商密模块就绪", "SM Ready"],
  statusTesting: ["自检中…", "Testing…"],
  statusError: ["模块阻断", "SM Locked"],
  statusInit: ["检查自检", "Self-Test"],
  cleanSpaces: ["清空白", "Clean"],
  copy: ["复制", "Copy"],
  copied: ["已复制", "Copied"],
  pasteVec: ["标准向量", "Std Vectors"],
  uploadCert: ["上传证书提公钥", "Load Cert PubKey"],
  run: ["执行计算", "Execute"],
  encrypt: ["加密", "Encrypt"],
  decrypt: ["解密", "Decrypt"],
  sign: ["签名", "Sign"],
  verify: ["验签", "Verify"],
  resultLabel: ["执行结果", "Output"],
  traceStep: ["查看逐轮过程 (Trace)", "Step-by-Step Trace"],
  offlineCheck: ["离线核验", "Verify Offline"],
  onlineOcspCheck: ["在线 OCSP 核验", "Online OCSP Query"],
  onlineCancelled: [
    "已取消在线 OCSP 查询",
    "Online OCSP query cancelled.",
  ],
};

// Active view lifecycle handle & handoff hooks
let _activeController = null;
let _activeHandoff = { onSendToHome: null, onSendToOp: null };

function ensureStyles() {
  if (typeof document === "undefined") return;
  const existing = document.querySelector(`link[${STYLE_LINK_ATTR}], link[href*="gmComplianceView.css"]`);
  if (existing) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./gmComplianceView.css", import.meta.url).href;
  link.setAttribute(STYLE_LINK_ATTR, "1");
  document.head.append(link);
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  let deferredValue;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "html") node.innerHTML = String(v);
    else if (k === "value") deferredValue = String(v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    node.append(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  if (deferredValue !== undefined) {
    if (tag === "input" || tag === "textarea" || tag === "select") node.value = deferredValue;
    else node.setAttribute("value", deferredValue);
  }
  return node;
}

function msym(name) {
  return el("span", { class: "msym", "aria-hidden": "true", html: iconSvg(name) });
}

function isZhLoc(loc) {
  return /^(zh|bo|ug|za|mn)/i.test(String(loc || "zh"));
}

function makeTr(explicitLang) {
  const lang = explicitLang || getLocale() || "zh";
  const zh = isZhLoc(lang);
  return {
    zh,
    lang,
    t(key, enFallback) {
      if (Array.isArray(I18N_DICT[key])) return zh ? I18N_DICT[key][0] : I18N_DICT[key][1];
      return zh ? key : (enFallback || key);
    },
    pair(zhStr, enStr) {
      return zh ? zhStr : enStr;
    },
  };
}

function parseQuerySection(options) {
  if (options && SECTION_IDS.includes(options.section)) return options.section;
  if (typeof location === "undefined") return "sm";
  const h = location.hash || "";
  const qIdx = h.indexOf("?");
  if (qIdx >= 0) {
    const s = new URLSearchParams(h.slice(qIdx + 1)).get("section");
    if (SECTION_IDS.includes(s)) return s;
  }
  if (location.search) {
    const s = new URLSearchParams(location.search).get("section");
    if (SECTION_IDS.includes(s)) return s;
  }
  return "sm";
}

function parseQueryEvalMode(options) {
  if (options && (options.mode === "project" || options.mode === "scoring")) return options.mode;
  if (typeof location === "undefined") return "scoring";
  const h = location.hash || "";
  const qIdx = h.indexOf("?");
  if (qIdx >= 0) {
    const m = new URLSearchParams(h.slice(qIdx + 1)).get("mode");
    if (m === "project" || m === "scoring") return m;
  }
  if (location.search) {
    const m = new URLSearchParams(location.search).get("mode");
    if (m === "project" || m === "scoring") return m;
  }
  return "scoring";
}

function syncUrlSection(section, evalMode) {
  try {
    if (typeof window === "undefined" || typeof location === "undefined" || !window.history?.replaceState) return;
    const h = location.hash || "#/gm";
    const qIdx = h.indexOf("?");
    const base = qIdx >= 0 ? h.slice(0, qIdx) : h;
    const params = new URLSearchParams(qIdx >= 0 ? h.slice(qIdx + 1) : "");
    params.set("section", section);
    if (section === "eval" && evalMode === "project") params.set("mode", "project");
    else params.delete("mode");
    const nextHash = `${base || "#/gm"}?${params.toString()}`;
    if (location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
  } catch {
    // Ignore history restrictions in sandboxed origins.
  }
}

// ============================================================
// Shared Data / Counter / Execution Helpers
// ============================================================

function cleanText(raw, mode = "strip") {
  const s = String(raw ?? "");
  if (mode === "pem") {
    return s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join("\n");
  }
  return s.replace(/\s+/g, "");
}

function decodeInputBytes(str, enc = "utf8") {
  const raw = String(str ?? "");
  if (enc === "hex") {
    const clean = raw.trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
    if (!clean) return new Uint8Array(0);
    return hexToBytes(clean);
  }
  if (enc === "base64") {
    const clean = raw.replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    return b64ToBytes(clean);
  }
  return TE.encode(raw);
}

function measureValue(val, enc = "utf8") {
  const s = String(val ?? "");
  if (!s) return { bytes: 0, bits: 0 };
  try {
    if (enc === "hex") {
      const c = s.trim().replace(/^0x/i, "").replace(/[\s:_-]+/g, "");
      if (/^[0-9a-fA-F]+$/.test(c)) {
        const b = Math.floor(c.length / 2);
        return { bytes: b, bits: c.length * 4 };
      }
    } else if (enc === "base64") {
      const u8 = b64ToBytes(s.replace(/\s+/g, ""));
      return { bytes: u8.length, bits: u8.length * 8 };
    } else if (enc === "dec") {
      const c = s.replace(/\s+/g, "");
      if (/^[0-9]+$/.test(c)) {
        const bits = BigInt(c) === 0n ? 1 : BigInt(c).toString(2).length;
        return { bytes: Math.ceil(bits / 8), bits };
      }
    } else if (enc === "bin") {
      const c = s.replace(/\s+/g, "");
      if (/^[01]+$/.test(c)) return { bytes: Math.ceil(c.length / 8), bits: c.length };
    }
  } catch {
    // Fallback to raw char/utf8 sizing below.
  }
  const b = TE.encode(s).length;
  return { bytes: b, bits: b * 8 };
}

function setFieldValue(inputEl, nextVal) {
  inputEl.value = String(nextVal ?? "");
  inputEl.dispatchEvent(new Event("input", { bubbles: true }));
}

function makeNumberControl(opts = {}) {
  const st = createNumberStepper({
    inputClassName: "gm-input mono",
    ...opts,
  });
  st.input.__stepperWrap = st.wrap;
  return st.input;
}

function makeField({
  label,
  control,
  counterEnc,
  wide = false,
}) {
  const tools = el("span", { class: "gm-field-tools" });
  let counterPill = null;
  if (counterEnc) {
    counterPill = el("span", { class: "gm-counter-pill" }, "0 B / 0 bit");
    const updateCount = () => {
      const enc = typeof counterEnc === "function" ? counterEnc() : counterEnc;
      const { bytes, bits } = measureValue(control.value, enc);
      counterPill.textContent = `${bytes} B / ${bits} bit`;
    };
    control.addEventListener("input", updateCount);
    control.addEventListener("change", updateCount);
    tools.append(counterPill);
    queueMicrotask(updateCount);
  }
  const editableTarget =
    !control.__stepperWrap &&
    (control.tagName === "TEXTAREA" ||
      (control.tagName === "INPUT" && !["file", "checkbox", "radio", "range", "hidden"].includes(control.type)))
      ? control
      : null;
  if (editableTarget) {
    attachTextContextMenu(editableTarget, {
      onChange: () => editableTarget.dispatchEvent(new Event("input", { bubbles: true })),
    });
  }
  return el(
    "div",
    { class: wide ? "gm-field wide" : "gm-field" },
    el("div", { class: "gm-field-top" }, el("span", { class: "gm-field-label" }, label), tools.childElementCount ? tools : null),
    control.__stepperWrap || control
  );
}

function makeOutputPane(tr, titleText, extraHeaderNodes = []) {
  const pre = el("pre", { class: "gm-result-box", tabindex: "0" }, "");
  attachTextContextMenu(pre, { readonly: true });
  const badge = el("span", { class: "gm-badge", hidden: true });
  const filesWrap = el("div", { class: "gm-bar-row" });
  const copyBtn = el(
    "button",
    {
      type: "button",
      class: "gm-btn sm",
      onclick: async () => {
        try {
          await writeClipboardText(pre.textContent || "");
          showToast(tr.t("copied"));
          animateFeedback(copyBtn);
        } catch {
          // Ignore clipboard unavailability.
        }
      },
    },
    msym("content_copy"),
    el("span", { text: tr.t("copy") })
  );

  const sendHomeBtn = el(
    "button",
    {
      type: "button",
      class: "gm-btn sm",
      hidden: true,
      onclick: () => {
        const val = (pre.textContent || "").trim();
        if (!val) return;
        if (typeof _activeHandoff.onSendToHome === "function") {
          _activeHandoff.onSendToHome(val);
        } else if (typeof window !== "undefined") {
          window.location.hash = val.length <= 1200 ? `#/?input=${encodeURIComponent(val)}` : "#/home";
        }
      },
    },
    msym("bolt"),
    el("span", { text: tr.pair("送入一把梭", "Magic") })
  );
  const sendOpBtn = el(
    "button",
    {
      type: "button",
      class: "gm-btn sm",
      hidden: true,
      onclick: (e) => {
        const val = (pre.textContent || "").trim();
        if (!val) return;
        if (typeof _activeHandoff.onSendToOp === "function") {
          _activeHandoff.onSendToOp(val, "", e.currentTarget);
        } else if (typeof window !== "undefined") {
          window.location.hash = "#/all";
        }
      },
    },
    msym("swap_horiz"),
    el("span", { text: tr.pair("送入算子…", "Send to Op…") })
  );

  const card = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("description"), el("span", { text: titleText || tr.t("resultLabel") })),
      el("div", { class: "gm-bar-row" }, badge, ...extraHeaderNodes, sendHomeBtn, sendOpBtn, copyBtn)
    ),
    pre,
    filesWrap
  );

  const blobUrls = [];
  function clearBlobs() {
    while (blobUrls.length) {
      try { URL.revokeObjectURL(blobUrls.pop()); } catch { /* ignore */ }
    }
  }

  return {
    card,
    pre,
    badge,
    filesWrap,
    clearBlobs,
    setResult(res, { state = "ok", badgeText = "" } = {}) {
      clearBlobs();
      filesWrap.replaceChildren();
      const unwrapped = typeof res === "string"
        ? { text: res, files: [] }
        : { text: res?.text ?? JSON.stringify(res, null, 2), files: Array.isArray(res?.files) ? res.files : [] };
      pre.dataset.state = state;
      pre.textContent = unwrapped.text || "";
      const hasActionable = state !== "error" && Boolean((unwrapped.text || "").trim());
      sendHomeBtn.hidden = !hasActionable;
      sendOpBtn.hidden = !hasActionable;
      if (badgeText) {
        badge.hidden = false;
        badge.className = `gm-badge ${state === "error" ? "err" : "ok"}`;
        badge.textContent = badgeText;
      } else {
        badge.hidden = true;
      }

      const imgs = [];
      for (const f of unwrapped.files) {
        if (!f || !f.bytes) continue;
        const dlBtn = el(
          "button",
          {
            type: "button",
            class: "gm-btn sm",
            onclick: () => downloadBytes(f.bytes, f.name || "output.bin", f.mime || "application/octet-stream"),
          },
          msym("download"),
          el("span", { text: `${f.name || "file"} (${fmtByteSize(f.bytes.length)})` })
        );
        filesWrap.append(dlBtn);
        if (f.mime && /^image\/(png|jpeg|gif|bmp|svg\+xml)/i.test(f.mime) && imgs.length < 4) {
          const blob = new Blob([f.bytes], { type: f.mime });
          const url = URL.createObjectURL(blob);
          blobUrls.push(url);
          imgs.push(
            el(
              "div",
              { class: "gm-seal-item" },
              el("img", { src: url, alt: f.name || "seal" }),
              el("span", { class: "gm-counter-pill", text: f.name || f.mime })
            )
          );
        }
      }
      if (imgs.length) {
        filesWrap.append(el("div", { class: "gm-seal-gallery wide" }, ...imgs));
      }
      animateFeedback(pre);
    },
    setError(err) {
      const msg = err && err.message ? err.message : String(err);
      this.setResult(msg, { state: "error", badgeText: tr.pair("执行异常", "Error") });
    },
  };
}

const EXTRA_SM_OPS = new Set([
  "sm2Sign", "sm2Verify", "sm2Cipher", "sm2ZeCalc", "sm2CoopSign",
  "certRevocationCheck", "ofdSealVerify", "certComplianceCheck",
  "certIssue", "certReplace", "cmsSignEnvelope", "cmsVerify", "timestampTokenParse",
]);

async function runLiveOp(opId, actionFn) {
  await ensureOp(opId);
  if (isProtectedSmOp(opId) || EXTRA_SM_OPS.has(opId)) {
    await ensureSmModuleReady();
  }
  const op = getOp(opId);
  if (!op) throw new Error(`未找到算子：${opId}`);
  return actionFn(op);
}

function makeCertUploadControl({ tr, summaryEl, onExtracted, label }) {
  const fileIn = el("input", {
    type: "file",
    hidden: true,
    accept: ".cer,.crt,.pem,.der,.pub,.key,.txt",
  });
  fileIn.addEventListener("change", async () => {
    const file = fileIn.files?.[0];
    fileIn.value = "";
    if (!file) return;
    try {
      const u8 = new Uint8Array(await file.arrayBuffer());
      const info = extractPublicKeyFromCert(u8);
      if (!info.ok) {
        if (summaryEl) summaryEl.textContent = info.error || tr.pair("证书/公钥解析失败", "Parse failed");
        showToast(info.error || tr.pair("证书解析失败", "Certificate parse error"));
        return;
      }
      if (summaryEl) {
        summaryEl.hidden = false;
        const meta = [
          `${tr.pair("文件", "File")}: ${file.name}`,
          `${tr.pair("算法", "Alg")}: ${info.alg.toUpperCase()}${info.curve ? ` (${info.curve})` : ""}`,
          `${info.bitLength} bit`,
          info.subject ? `Subject: ${info.subject}` : "",
        ].filter(Boolean).join(" | ");
        summaryEl.textContent = meta;
      }
      onExtracted(info, file.name);
      showToast(tr.pair(`已提取 ${info.alg.toUpperCase()} 公钥`, `Extracted ${info.alg.toUpperCase()} public key`));
    } catch (e) {
      showToast(e && e.message ? e.message : String(e));
    }
  });
  const btn = el(
    "button",
    { type: "button", class: "gm-btn sm tonal", onclick: () => fileIn.click() },
    msym("upload"),
    el("span", { text: label || tr.t("uploadCert") })
  );
  return { btn, fileIn };
}

function makeSubtabs(items, activeId, onChange, segmentKey) {
  const bar = el("div", {
    class: "gm-subtabs",
    role: "tablist",
    "data-segment-key": segmentKey || undefined,
  });
  const btns = new Map();
  for (const it of items) {
    const b = el(
      "button",
      {
        type: "button",
        role: "tab",
        class: it.id === activeId ? "on" : "",
        "aria-selected": it.id === activeId ? "true" : "false",
        "data-gm-sub": it.id,
        onclick: () => {
          for (const [id, node] of btns) {
            const on = id === it.id;
            node.classList.toggle("on", on);
            node.setAttribute("aria-selected", on ? "true" : "false");
          }
          onChange(it.id);
        },
      },
      it.icon ? msym(it.icon) : null,
      el("span", { text: it.label })
    );
    btns.set(it.id, b);
    bar.append(b);
  }
  return bar;
}

// ============================================================
// Section 1: 国密算法一站式工作台 (SM2 / SM3+SM4+ZUC / SM9)
// ============================================================

function buildSmSection({ tr, registerCleanup }) {
  const wrap = el("div", { class: "gm-stage" });
  const stage = el("div", { class: "gm-stage" });
  let subCleanup = () => {};

  function renderSub(id) {
    subCleanup();
    stage.replaceChildren();
    if (id === "sm2") subCleanup = buildSm2Panel(stage, tr);
    else if (id === "sm34zuc") subCleanup = buildSm34ZucPanel(stage, tr);
    else subCleanup = buildSm9Panel(stage, tr);
    enterSurface(stage, 6);
  }

  const subtabs = makeSubtabs(
    [
      { id: "sm2", label: "SM2", icon: "vpn_key" },
      { id: "sm34zuc", label: "SM3·SM4·ZUC", icon: "grid_view" },
      { id: "sm9", label: "SM9", icon: "fingerprint" },
    ],
    "sm2",
    renderSub,
    "gm-sub-sm"
  );

  wrap.append(subtabs, stage);
  renderSub("sm2");
  registerCleanup(() => subCleanup());
  return wrap;
}

function buildSm2Panel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("SM2 运算输出", "SM2 Output"));

  const modeSel = el("select", { class: "gm-select", "data-gm-sm2-mode": "1" },
    el("option", { value: "sign" }, tr.pair("数字签名 (GB/T 32918.2)", "Digital Sign")),
    el("option", { value: "verify" }, tr.pair("签名验证", "Signature Verify")),
    el("option", { value: "encrypt" }, tr.pair("公钥加密 (C1C3C2 / C1C2C3)", "Public Key Encrypt")),
    el("option", { value: "decrypt" }, tr.pair("私钥解密", "Private Key Decrypt")),
    el("option", { value: "ze" }, tr.pair("预处理 Z_A 与摘要 e 计算", "Precompute Z_A & Digest e")),
    el("option", { value: "keygen" }, tr.pair("生成 sm2p256v1 密钥对", "Generate sm2p256v1 KeyPair")),
    el("option", { value: "coop" }, tr.pair("两方协同签名 (d1 / d2)", "2-Party Co-Signing")),
    el("option", { value: "kex" }, tr.pair("两方密钥交换 (GB/T 32918.3)", "2-Party Key Exchange")),
    el("option", { value: "curve" }, tr.pair("查看 sm2p256v1 标准曲线参数", "Curve Parameters"))
  );

  const privIn = el("input", { class: "gm-input mono", type: "text", placeholder: "32B Hex dA" });
  const pubXIn = el("input", { class: "gm-input mono", type: "text", placeholder: "32B Hex x" });
  const pubYIn = el("input", { class: "gm-input mono", type: "text", placeholder: "32B Hex y" });
  const idaIn = el("input", { class: "gm-input mono", type: "text", value: "1234567812345678" });
  const fixedKIn = el("input", { class: "gm-input mono", type: "text", placeholder: tr.pair("留空=安全随机 k；填 32B hex 可复现向量", "Empty=random k; optional 32B hex for KAT") });
  const encSel = el("select", { class: "gm-select" },
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "base64" }, "Base64")
  );
  const cipherFmtSel = el("select", { class: "gm-select" },
    el("option", { value: "c1c3c2" }, "C1||C3||C2 (GB/T 32918.4)"),
    el("option", { value: "c1c2c3" }, "C1||C2||C3 (GM/T 0009-2023)")
  );
  const msgIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("消息明文或密文…", "Message / Ciphertext…") });
  const sigRIn = el("input", { class: "gm-input mono", type: "text", placeholder: "32B Hex r" });
  const sigSIn = el("input", { class: "gm-input mono", type: "text", placeholder: "32B Hex s" });

  // Co-sign & KEX extra fields
  const extraPrivIn = el("input", { class: "gm-input mono", type: "text", placeholder: tr.pair("协同 d2 或 KEX dB (Hex)", "Co-sign d2 or KEX dB (Hex)") });
  const extraIdBIn = el("input", { class: "gm-input mono", type: "text", value: "ALICE123@YAHOO.COM" });
  const coopModeSel = el("select", { class: "gm-select" },
    el("option", { value: "inv_sign" }, "1+d ≡ d1·d2 (inv_sign)"),
    el("option", { value: "inv_key" }, "1+d ≡ (d1·d2)^(-1) (inv_key)")
  );

  const certSummary = el("div", { class: "gm-cert-summary", hidden: true });
  const certUp = makeCertUploadControl({
    tr,
    summaryEl: certSummary,
    onExtracted(info) {
      if (info.alg === "sm2" || info.xHex) {
        setFieldValue(pubXIn, info.xHex);
        setFieldValue(pubYIn, info.yHex);
      } else {
        showToast(tr.pair(`检测到 ${info.alg.toUpperCase()} 证书，请切换到「非对称工具」`, `Detected ${info.alg.toUpperCase()} cert`));
      }
    },
  });

  const extraBox = el("div", { class: "gm-form-grid" });
  function syncModeFields(animate = false) {
    const m = modeSel.value;
    extraBox.replaceChildren();
    if (m === "sign" || m === "encrypt") {
      extraBox.append(makeField({ label: tr.pair("可选固定随机数 k (Hex)", "Optional fixed nonce k"), control: fixedKIn, counterEnc: "hex", tr }));
    }
    if (m === "encrypt" || m === "decrypt") {
      extraBox.append(makeField({ label: tr.pair("密文拼装序", "Cipher Order"), control: cipherFmtSel, cleanMode: false, tr }));
    }
    if (m === "verify") {
      extraBox.append(
        makeField({ label: "r (Hex)", control: sigRIn, counterEnc: "hex", tr }),
        makeField({ label: "s (Hex)", control: sigSIn, counterEnc: "hex", tr })
      );
    }
    if (m === "coop") {
      extraBox.append(
        makeField({ label: tr.pair("协同模式", "Co-sign Mode"), control: coopModeSel, cleanMode: false, tr }),
        makeField({ label: "d2 (Hex)", control: extraPrivIn, counterEnc: "hex", tr })
      );
    }
    if (m === "kex") {
      extraBox.append(
        makeField({ label: tr.pair("响应方私钥 dB (Hex)", "Responder Priv dB"), control: extraPrivIn, counterEnc: "hex", tr }),
        makeField({ label: tr.pair("响应方标识 ID_B", "Responder ID_B"), control: extraIdBIn, counterEnc: "utf8", tr })
      );
    }
    if (animate && extraBox.childElementCount) enterSurface(extraBox, 5, { duration: 155 });
  }
  modeSel.addEventListener("change", () => syncModeFields(true));
  syncModeFields();

  // Vector buttons
  const fillVec = (kind) => {
    const v = GM_STANDARD_VECTORS.sm2[kind];
    if (!v) return;
    if (kind === "sign") {
      modeSel.value = "sign";
      syncModeFields();
      setFieldValue(privIn, v.privKey);
      setFieldValue(pubXIn, v.pubX);
      setFieldValue(pubYIn, v.pubY);
      setFieldValue(idaIn, v.ida);
      setFieldValue(fixedKIn, v.fixedK);
      encSel.value = v.dataEnc;
      setFieldValue(msgIn, v.message);
    } else if (kind === "encrypt") {
      modeSel.value = "encrypt";
      syncModeFields();
      setFieldValue(privIn, v.privKey);
      setFieldValue(pubXIn, v.pubX);
      setFieldValue(pubYIn, v.pubY);
      setFieldValue(fixedKIn, v.fixedK);
      cipherFmtSel.value = v.format;
      encSel.value = v.dataEnc;
      setFieldValue(msgIn, v.message);
    } else if (kind === "kex") {
      modeSel.value = "kex";
      syncModeFields();
      setFieldValue(privIn, v.privA);
      setFieldValue(extraPrivIn, v.privB);
      setFieldValue(idaIn, v.ida);
      setFieldValue(extraIdBIn, v.idaB);
    } else if (kind === "coop") {
      modeSel.value = "coop";
      syncModeFields();
      coopModeSel.value = v.protocolMode;
      setFieldValue(privIn, v.d1);
      setFieldValue(extraPrivIn, v.d2);
      setFieldValue(idaIn, v.userId);
      encSel.value = "utf8";
      setFieldValue(msgIn, v.message);
    }
    showToast(`${tr.pair("已填入", "Loaded")}: ${tr.zh ? v.labelZh : v.labelEn}`);
  };

  async function runSm2() {
    const m = modeSel.value;
    try {
      if (m === "curve") {
        await ensureSmModuleReady();
        const pad = (x) => x.toString(16).padStart(64, "0");
        out.setResult([
          "=== SM2 推荐椭圆曲线参数 sm2p256v1 (GB/T 32918.5-2017) ===",
          `p  = ${pad(SM2_CURVE.p)}`,
          `a  = ${pad(SM2_CURVE.a)}`,
          `b  = ${pad(SM2_CURVE.b)}`,
          `n  = ${pad(SM2_CURVE.n)}`,
          `Gx = ${pad(SM2_CURVE.Gx)}`,
          `Gy = ${pad(SM2_CURVE.Gy)}`,
        ].join("\n"), { badgeText: "sm2p256v1" });
        return;
      }

      if (m === "keygen") {
        const res = await runLiveOp("sm2KeyGen", (op) => op.run("", {}));
        const unwrapped = typeof res === "string" ? res : res.text;
        const dm = unwrapped.match(/d\s*=\s*([0-9a-fA-F]{64})/);
        const xm = unwrapped.match(/x\s*=\s*([0-9a-fA-F]{64})/);
        const ym = unwrapped.match(/y\s*=\s*([0-9a-fA-F]{64})/);
        if (dm) setFieldValue(privIn, dm[1]);
        if (xm) setFieldValue(pubXIn, xm[1]);
        if (ym) setFieldValue(pubYIn, ym[1]);
        out.setResult(res, { badgeText: tr.pair("密钥生成成功", "KeyPair Ready") });
        return;
      }

      if (m === "ze") {
        const px = cleanText(pubXIn.value);
        const py = cleanText(pubYIn.value);
        const pub = px && py ? `04${px}${py}` : px;
        const res = await runLiveOp("sm2ZeCalc", (op) =>
          op.run(msgIn.value, { pubkey: pub, userId: idaIn.value, userIdEnc: "utf8", msgEnc: encSel.value, outputFormat: "report" })
        );
        out.setResult(res, { badgeText: "ZA / e" });
        return;
      }

      if (m === "sign") {
        const fk = cleanText(fixedKIn.value);
        if (fk) {
          await ensureOp("sm2Sign");
          await ensureSmModuleReady();
          const msgBytes = decodeInputBytes(msgIn.value, encSel.value);
          const idBytes = TE.encode(idaIn.value || "1234567812345678");
          const dA = BigInt("0x" + cleanText(privIn.value));
          const px = pubXIn.value.trim() ? BigInt("0x" + cleanText(pubXIn.value)) : null;
          const py = pubYIn.value.trim() ? BigInt("0x" + cleanText(pubYIn.value)) : null;
          const kBig = BigInt("0x" + fk);
          const sig = sm2Sign(msgBytes, dA, idBytes, px, py, kBig);
          const rHex = sig.r.toString(16).padStart(64, "0");
          const sHex = sig.s.toString(16).padStart(64, "0");
          setFieldValue(sigRIn, rHex);
          setFieldValue(sigSIn, sHex);
          out.setResult([
            "=== SM2 数字签名 (固定 k 向量复现模式, GB/T 32918.2) ===",
            `r (32B) = ${rHex}`,
            `s (32B) = ${sHex}`,
            `r||s    = ${rHex}${sHex}`,
          ].join("\n"), { badgeText: "Deterministic Sign" });
          return;
        }
        const res = await runLiveOp("sm2Sign", (op) =>
          op.run(msgIn.value, {
            privKey: cleanText(privIn.value),
            pubX: cleanText(pubXIn.value),
            pubY: cleanText(pubYIn.value),
            ida: idaIn.value,
            dataEnc: encSel.value,
            outEnc: "hex",
          })
        );
        const hexClean = cleanText(res);
        if (/^[0-9a-fA-F]{128}$/.test(hexClean)) {
          setFieldValue(sigRIn, hexClean.slice(0, 64));
          setFieldValue(sigSIn, hexClean.slice(64, 128));
        } else {
          const rm = String(res).match(/r\s*(?:\(hex\)|=|:)\s*([0-9a-fA-F]{64})/i);
          const sm = String(res).match(/s\s*(?:\(hex\)|=|:)\s*([0-9a-fA-F]{64})/i);
          if (rm) setFieldValue(sigRIn, rm[1]);
          if (sm) setFieldValue(sigSIn, sm[1]);
        }
        out.setResult(res, { badgeText: tr.pair("签名完成", "Signed") });
        return;
      }

      if (m === "verify") {
        const res = await runLiveOp("sm2Verify", (op) =>
          op.run(msgIn.value, {
            pubX: cleanText(pubXIn.value),
            pubY: cleanText(pubYIn.value),
            ida: idaIn.value,
            r: cleanText(sigRIn.value),
            s: cleanText(sigSIn.value),
            dataEnc: encSel.value,
          })
        );
        const passed = /✓|通过|valid/i.test(String(res)) && !/✗|无效|失败|failed/i.test(String(res));
        out.setResult(res, {
          state: passed ? "ok" : "error",
          badgeText: passed ? tr.pair("验签通过", "Valid") : tr.pair("验签未通过", "Invalid"),
        });
        return;
      }

      if (m === "coop") {
        const res = await runLiveOp("sm2CoopSign", (op) =>
          op.run(msgIn.value, {
            protocolMode: coopModeSel.value,
            d1: cleanText(privIn.value),
            d2: cleanText(extraPrivIn.value),
            userId: idaIn.value,
            msgEnc: encSel.value,
            outputFormat: "report",
          })
        );
        out.setResult(res, { badgeText: tr.pair("协同签名完成", "Co-Signed") });
        return;
      }

      if (m === "encrypt") {
        const fk = cleanText(fixedKIn.value);
        if (fk) {
          await ensureOp("sm2Cipher");
          await ensureSmModuleReady();
          const msgBytes = decodeInputBytes(msgIn.value, encSel.value);
          const px = BigInt("0x" + cleanText(pubXIn.value));
          const py = BigInt("0x" + cleanText(pubYIn.value));
          const kBig = BigInt("0x" + fk);
          const enc = sm2Encrypt(msgBytes, px, py, kBig, cipherFmtSel.value);
          const hex = bytesToHex(enc.cipher);
          out.setResult([
            `=== SM2 公钥加密 (固定 k 向量复现模式, ${cipherFmtSel.value.toUpperCase()}) ===`,
            `Cipher (${enc.cipher.length}B Hex) = ${hex}`,
          ].join("\n"), { badgeText: "Deterministic Enc" });
          return;
        }
        const res = await runLiveOp("sm2Cipher", (op) =>
          op.encode(msgIn.value, {
            pubX: cleanText(pubXIn.value),
            pubY: cleanText(pubYIn.value),
            format: cipherFmtSel.value,
            c1Encoding: "04",
            dataEnc: encSel.value,
            outEnc: "hex",
          })
        );
        out.setResult(res, { badgeText: tr.pair("加密完成", "Encrypted") });
        return;
      }

      if (m === "decrypt") {
        const res = await runLiveOp("sm2Cipher", (op) =>
          op.decode(cleanText(msgIn.value), {
            privKey: cleanText(privIn.value),
            format: cipherFmtSel.value,
            c1Encoding: "04",
            dataEnc: encSel.value === "base64" ? "base64" : "hex",
            outEnc: "utf8",
          })
        );
        out.setResult(res, { badgeText: tr.pair("解密成功", "Decrypted") });
        return;
      }

      if (m === "kex") {
        const res = await runLiveOp("sm2KeyExchange", (op) =>
          op.run("", {
            privKey: cleanText(privIn.value),
            privKeyB: cleanText(extraPrivIn.value),
            ida: idaIn.value,
            idaB: extraIdBIn.value,
            klen: 128,
          })
        );
        out.setResult(res, { badgeText: "SM2 KEX" });
      }
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("vpn_key"), el("span", { text: "SM2 (sm2p256v1)" })),
      el("div", { class: "gm-bar-row" }, certUp.btn, certUp.fileIn)
    ),
    certSummary,
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillVec("sign") }, "App A.2 签名"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillVec("encrypt") }, "App A.2 加密"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillVec("kex") }, "App A.2 KEX"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillVec("coop") }, tr.pair("协同预设", "Co-Sign"))
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("操作模式", "Operation"), control: modeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("数据编码", "Input Encoding"), control: encSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("用户标识 ID_A", "User ID_A"), control: idaIn, counterEnc: "utf8", tr }),
      makeField({ label: tr.pair("私钥 dA (Hex)", "Private Key dA"), control: privIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("公钥 x (Hex)", "Public Key X"), control: pubXIn, counterEnc: "hex", tr }),
      makeField({ label: tr.pair("公钥 y (Hex)", "Public Key Y"), control: pubYIn, counterEnc: "hex", tr })
    ),
    extraBox,
    makeField({ label: tr.pair("消息 / 密文", "Message / Ciphertext"), control: msgIn, counterEnc: () => encSel.value, wide: true, tr }),
    el(
      "div",
      { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "sm2-run", onclick: runSm2 }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildSm34ZucPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("SM3 / SM4 / ZUC 输出", "SM3 / SM4 / ZUC Output"));

  // ---- SM3 Card ----
  const sm3EncSel = el("select", { class: "gm-select" },
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "base64" }, "Base64")
  );
  const sm3In = el("textarea", { class: "gm-textarea mono", placeholder: "abc" });
  const sm3RoundsIn = makeNumberControl({ value: "64", min: 1, max: 64, step: 1 });

  async function runSm3() {
    try {
      await ensureOp("sm3");
      await ensureSmModuleReady();
      const rounds = Math.max(1, Math.min(64, Number(sm3RoundsIn.value || 64)));
      let digestHex;
      if (sm3EncSel.value === "utf8" && rounds === 64) {
        digestHex = await getOp("sm3").run(sm3In.value, { length: 256, rounds: 64 });
      } else {
        const bytes = decodeInputBytes(sm3In.value, sm3EncSel.value);
        digestHex = bytesToHex(sm3Bytes(bytes, rounds, 256));
      }
      const u8 = hexToBytes(digestHex);
      out.setResult([
        `=== SM3 杂凑计算 (GB/T 32905-2016, rounds=${rounds}) ===`,
        `Hex (lower) = ${digestHex}`,
        `Hex (upper) = ${digestHex.toUpperCase()}`,
        `Base64      = ${bytesToB64(u8)}`,
      ].join("\n"), { badgeText: "SM3 256-bit" });
    } catch (e) {
      out.setError(e);
    }
  }

  // ---- SM4 Card ----
  const sm4ModeSel = el("select", { class: "gm-select", "data-gm-sm4-mode": "1" },
    el("option", { value: "ECB" }, "ECB"),
    el("option", { value: "CBC" }, "CBC"),
    el("option", { value: "CFB" }, "CFB"),
    el("option", { value: "OFB" }, "OFB"),
    el("option", { value: "CTR" }, "CTR"),
    el("option", { value: "GCM" }, "GCM (AEAD)"),
    el("option", { value: "CCM" }, "CCM (AEAD)")
  );
  const sm4PadSel = el("select", { class: "gm-select" },
    el("option", { value: "pkcs7" }, "PKCS#7"),
    el("option", { value: "none" }, "NoPadding"),
    el("option", { value: "zero" }, "Zero"),
    el("option", { value: "bit" }, "Bit (0x80)")
  );
  const sm4KeyEncSel = el("select", { class: "gm-select" },
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "base64" }, "Base64")
  );
  const sm4InEncSel = el("select", { class: "gm-select" },
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "base64" }, "Base64")
  );
  const sm4OutEncSel = el("select", { class: "gm-select" },
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "base64" }, "Base64"),
    el("option", { value: "utf8" }, "UTF-8")
  );
  const sm4KeyIn = el("input", { class: "gm-input mono", type: "text", placeholder: "16B key (e.g. 0123456789abcdeffedcba9876543210)" });
  const sm4IvIn = el("input", { class: "gm-input mono", type: "text", placeholder: "16B / 12B IV (Hex)" });
  const sm4AadIn = el("input", { class: "gm-input mono", type: "text", placeholder: "GCM/CCM AAD (Hex)" });
  const sm4DataIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("输入明文或密文…", "Plaintext or ciphertext…") });

  const fillSm4 = (kind) => {
    const v = GM_STANDARD_VECTORS.sm4[kind];
    if (!v) return;
    sm4ModeSel.value = v.mode;
    sm4PadSel.value = v.padding;
    sm4KeyEncSel.value = v.keyEnc;
    sm4InEncSel.value = "hex";
    sm4OutEncSel.value = "hex";
    setFieldValue(sm4KeyIn, v.key);
    setFieldValue(sm4IvIn, v.iv || "");
    setFieldValue(sm4AadIn, v.aad || "");
    setFieldValue(sm4DataIn, v.plaintextHex);
    showToast(`${tr.pair("已填入", "Loaded")}: ${tr.zh ? v.labelZh : v.labelEn}`);
  };

  async function runSm4(dir) {
    try {
      const params = {
        key: cleanText(sm4KeyIn.value, sm4KeyEncSel.value === "utf8" ? "pem" : "strip"),
        keyEnc: sm4KeyEncSel.value,
        mode: sm4ModeSel.value,
        iv: cleanText(sm4IvIn.value),
        ivEnc: "hex",
        padding: sm4PadSel.value,
        aad: cleanText(sm4AadIn.value),
        aadEnc: "hex",
        includeIv: "off",
        tagLen: "128",
        ivLen: String(Math.max(7, Math.min(16, Math.floor(cleanText(sm4IvIn.value).length / 2) || 12))),
        outEnc: sm4OutEncSel.value,
      };
      const rawBytes = decodeInputBytes(sm4DataIn.value, sm4InEncSel.value);
      params.rawBytes = rawBytes;
      const res = await runLiveOp("sm4", (op) =>
        dir === "encrypt" ? op.encode("", params) : op.decode("", params)
      );
      out.setResult(res, { badgeText: `SM4-${sm4ModeSel.value} ${dir === "encrypt" ? tr.t("encrypt") : tr.t("decrypt")}` });
    } catch (e) {
      out.setError(e);
    }
  }

  function openSm4Trace() {
    const mode = sm4ModeSel.value;
    const supported = ["ECB", "CBC", "CFB", "OFB", "CTR"];
    const traceMode = supported.includes(mode) ? mode : "CTR";
    if (!supported.includes(mode)) {
      showToast(tr.pair(`${mode} 模式逐轮演示已切换为底层 CTR 轮过程`, `Step trace maps ${mode} to underlying CTR rounds`));
    }
    const dataEnc = sm4InEncSel.value;
    openCipherTraceDrawer({
      initialParams: {
        alg: "SM4",
        dir: "encrypt",
        mode: traceMode,
        padding: ["pkcs7", "zero", "none"].includes(sm4PadSel.value) ? sm4PadSel.value : "none",
        dataEnc,
        key: cleanText(sm4KeyIn.value) || GM_STANDARD_VECTORS.sm4.ecb.key,
        iv: cleanText(sm4IvIn.value) || "000102030405060708090a0b0c0d0e0f",
        data: sm4DataIn.value.trim() || GM_STANDARD_VECTORS.sm4.ecb.plaintextHex,
      },
      lang: tr.zh ? "zh" : "en",
    });
  }

  // ---- ZUC Card ----
  const zucAlgSel = el("select", { class: "gm-select", "data-gm-zuc-alg": "1" },
    el("option", { value: "zuc" }, "ZUC-128 (GB/T 33133.1 / GM/T 0001.1)"),
    el("option", { value: "zucEea3" }, "128-EEA3 (3GPP TS 35.221 / GB/T 33133.2)"),
    el("option", { value: "zucEia3" }, "128-EIA3 (3GPP TS 35.221 / GB/T 33133.3)"),
    el("option", { value: "zuc256" }, "ZUC-256 (Spec v1.1 Stream)"),
    el("option", { value: "zuc256Mac" }, "ZUC-256-MAC (Spec v1.1 32/64/128-bit)"),
    el("option", { value: "zucGxm" }, "ZUC-GXM (GM/T 0001.4 AEAD)"),
    el("option", { value: "zucMur" }, "ZUC-MUR (GM/T 0001.4 AEAD)")
  );
  const zucKeyIn = el("input", { class: "gm-input mono", type: "text", value: "00000000000000000000000000000000", placeholder: "16B (ZUC-128) / 32B (ZUC-256) Hex" });
  const zucKey2In = el("input", { class: "gm-input mono", type: "text", placeholder: "ZUC-MUR K2 (16B Hex)" });
  const zucIvIn = el("input", { class: "gm-input mono", type: "text", value: "00000000000000000000000000000000", placeholder: "16B (ZUC-128/AEAD) / 23B (ZUC-256) Hex" });
  const zucCountIn = el("input", { class: "gm-input mono", type: "text", value: "66035492", placeholder: "32-bit COUNT (Hex, e.g. 66035492)" });
  const zucBearerIn = makeNumberControl({ value: "15", min: 0, max: 31, step: 1 });
  const zucDirSel = el("select", { class: "gm-select" },
    el("option", { value: "0" }, tr.pair("0 (上行 Uplink)", "0 (Uplink)")),
    el("option", { value: "1" }, tr.pair("1 (下行 Downlink)", "1 (Downlink)"))
  );
  const zucBitLenIn = el("input", { class: "gm-input mono", type: "text", value: "", placeholder: tr.pair("留空=全字节；如 193 / 1 / 400", "Empty=all bytes; e.g. 193 / 1 / 400") });
  const zucTagBitsSel = el("select", { class: "gm-select" },
    el("option", { value: "128" }, "128 bit"),
    el("option", { value: "64" }, "64 bit"),
    el("option", { value: "32" }, "32 bit")
  );
  const zucHIn = el("input", { class: "gm-input mono", type: "text", placeholder: "GXM/MUR H (16B Hex)" });
  const zucAadIn = el("input", { class: "gm-input mono", type: "text", placeholder: "AAD (Hex)" });
  const zucTagIn = el("input", { class: "gm-input mono", type: "text", placeholder: tr.pair("校验 Tag / MAC (Hex, 可选)", "Expected Tag / MAC (Hex, optional)") });
  const zucDataIn = el("textarea", { class: "gm-textarea mono", value: "0000000000000000" });

  const zucDynamicBox = el("div", { class: "gm-form-grid" });
  const zucActionRow = el("div", { class: "gm-bar-row" });

  function syncZucFields(animate = false) {
    const alg = zucAlgSel.value;
    zucDynamicBox.replaceChildren();
    if (alg === "zuc") {
      zucDynamicBox.append(makeField({ label: "IV (16B Hex)", control: zucIvIn, counterEnc: "hex", tr }));
    } else if (alg === "zucEea3") {
      zucDynamicBox.append(
        makeField({ label: "COUNT (32-bit Hex)", control: zucCountIn, counterEnc: "hex", tr }),
        makeField({ label: "BEARER (0..31)", control: zucBearerIn, cleanMode: false, tr }),
        makeField({ label: "DIRECTION (0/1)", control: zucDirSel, cleanMode: false, tr }),
        makeField({ label: tr.pair("有效位数 bitLength", "Bit Length"), control: zucBitLenIn, tr })
      );
    } else if (alg === "zucEia3") {
      zucDynamicBox.append(
        makeField({ label: "COUNT (32-bit Hex)", control: zucCountIn, counterEnc: "hex", tr }),
        makeField({ label: "BEARER (0..31)", control: zucBearerIn, cleanMode: false, tr }),
        makeField({ label: "DIRECTION (0/1)", control: zucDirSel, cleanMode: false, tr }),
        makeField({ label: tr.pair("有效位数 bitLength", "Bit Length"), control: zucBitLenIn, tr }),
        makeField({ label: tr.pair("待验 MAC (4B Hex)", "Expected MAC (4B Hex)"), control: zucTagIn, counterEnc: "hex", wide: true, tr })
      );
    } else if (alg === "zuc256") {
      zucDynamicBox.append(
        makeField({ label: "IV (23B / 184-bit Hex)", control: zucIvIn, counterEnc: "hex", tr }),
        makeField({ label: tr.pair("有效位数 bitLength", "Bit Length"), control: zucBitLenIn, tr })
      );
    } else if (alg === "zuc256Mac") {
      zucDynamicBox.append(
        makeField({ label: "IV (23B / 184-bit Hex)", control: zucIvIn, counterEnc: "hex", tr }),
        makeField({ label: tr.pair("标签位数 tagBits", "Tag Bits"), control: zucTagBitsSel, cleanMode: false, tr }),
        makeField({ label: tr.pair("有效位数 bitLength", "Bit Length"), control: zucBitLenIn, tr }),
        makeField({ label: tr.pair("待验 Tag (Hex)", "Expected Tag (Hex)"), control: zucTagIn, counterEnc: "hex", tr })
      );
    } else if (alg === "zucGxm") {
      zucDynamicBox.append(
        makeField({ label: "IV (16B Hex)", control: zucIvIn, counterEnc: "hex", tr }),
        makeField({ label: "H (16B Hex)", control: zucHIn, counterEnc: "hex", tr }),
        makeField({ label: "AAD (Hex)", control: zucAadIn, counterEnc: "hex", tr }),
        makeField({ label: tr.pair("标签位数 tagBits", "Tag Bits"), control: zucTagBitsSel, cleanMode: false, tr }),
        makeField({ label: tr.pair("独立 Tag (解密可选)", "Separate Tag (Optional)"), control: zucTagIn, counterEnc: "hex", wide: true, tr })
      );
    } else if (alg === "zucMur") {
      zucDynamicBox.append(
        makeField({ label: "K2 (16B Hex)", control: zucKey2In, counterEnc: "hex", tr }),
        makeField({ label: "IV (16B Hex)", control: zucIvIn, counterEnc: "hex", tr }),
        makeField({ label: "H (16B Hex)", control: zucHIn, counterEnc: "hex", tr }),
        makeField({ label: "AAD (Hex)", control: zucAadIn, counterEnc: "hex", tr }),
        makeField({ label: tr.pair("标签位数 tagBits", "Tag Bits"), control: zucTagBitsSel, cleanMode: false, tr }),
        makeField({ label: tr.pair("独立 Tag (解密可选)", "Separate Tag (Optional)"), control: zucTagIn, counterEnc: "hex", tr })
      );
    }

    zucActionRow.replaceChildren();
    if (alg === "zucEia3" || alg === "zuc256Mac") {
      zucActionRow.append(
        el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "zuc-mac", onclick: () => runZuc("mac") }, msym("bolt"), el("span", { text: tr.pair("计算 MAC / Tag", "Compute MAC") })),
        el("button", { type: "button", class: "gm-btn", "data-gm-action": "zuc-verify", onclick: () => runZuc("verify") }, msym("check_circle"), el("span", { text: tr.pair("校验 MAC / Tag", "Verify MAC") }))
      );
    } else {
      zucActionRow.append(
        el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "zuc-enc", onclick: () => runZuc("encrypt") }, msym("lock"), el("span", { text: tr.t("encrypt") })),
        el("button", { type: "button", class: "gm-btn", "data-gm-action": "zuc-dec", onclick: () => runZuc("decrypt") }, msym("key"), el("span", { text: tr.t("decrypt") }))
      );
    }
    if (animate && zucDynamicBox.childElementCount) enterSurface(zucDynamicBox, 5, { duration: 155 });
  }
  zucAlgSel.addEventListener("change", () => syncZucFields(true));

  const fillZuc = (kind) => {
    const v = GM_STANDARD_VECTORS.zuc[kind];
    if (!v) return;
    if (kind === "zuc128") {
      zucAlgSel.value = "zuc";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucIvIn, v.iv);
      setFieldValue(zucBitLenIn, "");
      setFieldValue(zucDataIn, v.plaintextHex);
    } else if (kind === "eea3") {
      zucAlgSel.value = "zucEea3";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucCountIn, v.count);
      setFieldValue(zucBearerIn, String(v.bearer));
      zucDirSel.value = String(v.direction);
      setFieldValue(zucBitLenIn, String(v.bitLength));
      setFieldValue(zucDataIn, v.plaintextHex);
    } else if (kind === "eia3") {
      zucAlgSel.value = "zucEia3";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucCountIn, v.count);
      setFieldValue(zucBearerIn, String(v.bearer));
      zucDirSel.value = String(v.direction);
      setFieldValue(zucBitLenIn, String(v.bitLength));
      setFieldValue(zucTagIn, v.expectedMacHex);
      setFieldValue(zucDataIn, v.messageHex);
    } else if (kind === "zuc256") {
      zucAlgSel.value = "zuc256";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucIvIn, v.iv);
      setFieldValue(zucBitLenIn, String(v.bitLength));
      setFieldValue(zucDataIn, v.plaintextHex);
    } else if (kind === "zuc256Mac") {
      zucAlgSel.value = "zuc256Mac";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucIvIn, v.iv);
      zucTagBitsSel.value = String(v.tagBits || "128");
      setFieldValue(zucBitLenIn, String(v.bitLength));
      setFieldValue(zucTagIn, v.expectedTagHex);
      setFieldValue(zucDataIn, v.messageHex);
    } else if (kind === "zucGxm") {
      zucAlgSel.value = "zucGxm";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucIvIn, v.iv);
      setFieldValue(zucHIn, v.h);
      setFieldValue(zucAadIn, v.aad);
      zucTagBitsSel.value = String(v.tagBits || 128);
      setFieldValue(zucTagIn, "");
      setFieldValue(zucDataIn, v.plaintextHex);
    } else if (kind === "zucMur") {
      zucAlgSel.value = "zucMur";
      syncZucFields();
      setFieldValue(zucKeyIn, v.key);
      setFieldValue(zucKey2In, v.key2);
      setFieldValue(zucIvIn, v.iv);
      setFieldValue(zucHIn, v.h);
      setFieldValue(zucAadIn, v.aad);
      zucTagBitsSel.value = String(v.tagBits || 128);
      setFieldValue(zucTagIn, "");
      setFieldValue(zucDataIn, v.plaintextHex);
    }
    showToast(`${tr.pair("已填入", "Loaded")}: ${tr.zh ? v.labelZh : v.labelEn}`);
  };

  async function runZuc(action) {
    try {
      const alg = zucAlgSel.value;
      const dataHex = cleanText(zucDataIn.value);
      const rawBytes = decodeInputBytes(zucDataIn.value, "hex");
      const bitLenStr = cleanText(zucBitLenIn.value);
      const bitLengthOpt = bitLenStr !== "" ? { bitLength: Number(bitLenStr) } : {};

      if (alg === "zuc") {
        const params = {
          key: cleanText(zucKeyIn.value),
          iv: cleanText(zucIvIn.value),
          outEnc: "hex",
          rawBytes,
        };
        const res = await runLiveOp("zuc", (op) => (action === "encrypt" ? op.encode("", params) : op.decode("", params)));
        out.setResult(res, { badgeText: `ZUC-128 ${action === "encrypt" ? tr.t("encrypt") : tr.t("decrypt")}` });
        return;
      }

      if (alg === "zucEea3") {
        const params = {
          key: cleanText(zucKeyIn.value),
          count: cleanText(zucCountIn.value),
          bearer: Number(zucBearerIn.value || 0),
          direction: Number(zucDirSel.value || 0),
          ...bitLengthOpt,
          inEnc: "hex",
          outEnc: "hex",
          rawBytes,
        };
        const res = await runLiveOp("zucEea3", (op) => (action === "encrypt" ? op.encode(dataHex, params) : op.decode(dataHex, params)));
        out.setResult(res, { badgeText: `128-EEA3 ${action === "encrypt" ? tr.t("encrypt") : tr.t("decrypt")}` });
        return;
      }

      if (alg === "zucEia3") {
        const mode = action === "verify" ? "verify" : "mac";
        const params = {
          mode,
          key: cleanText(zucKeyIn.value),
          count: cleanText(zucCountIn.value),
          bearer: Number(zucBearerIn.value || 0),
          direction: Number(zucDirSel.value || 0),
          ...bitLengthOpt,
          expectedMac: cleanText(zucTagIn.value),
          inEnc: "hex",
          rawBytes,
        };
        const res = await runLiveOp("zucEia3", (op) => op.run(dataHex, params));
        const txt = typeof res === "string" ? res : (res?.text || "");
        if (mode === "verify") {
          const passed = /✓|通过|valid|pass/i.test(txt) && !/✗|无效|失败|fail|mismatch/i.test(txt);
          out.setResult(res, { state: passed ? "ok" : "error", badgeText: passed ? "128-EIA3 Valid" : "128-EIA3 Invalid" });
        } else {
          out.setResult(res, { badgeText: "128-EIA3 MAC" });
        }
        return;
      }

      if (alg === "zuc256") {
        const params = {
          key: cleanText(zucKeyIn.value),
          iv: cleanText(zucIvIn.value),
          ...bitLengthOpt,
          inEnc: "hex",
          outEnc: "hex",
          rawBytes,
        };
        const res = await runLiveOp("zuc256", (op) => (action === "encrypt" ? op.encode(dataHex, params) : op.decode(dataHex, params)));
        out.setResult(res, { badgeText: `ZUC-256 ${action === "encrypt" ? tr.t("encrypt") : tr.t("decrypt")}` });
        return;
      }

      if (alg === "zuc256Mac") {
        const mode = action === "verify" ? "verify" : "mac";
        const params = {
          mode,
          key: cleanText(zucKeyIn.value),
          iv: cleanText(zucIvIn.value),
          tagBits: zucTagBitsSel.value || "128",
          ...bitLengthOpt,
          expectedTag: cleanText(zucTagIn.value),
          inEnc: "hex",
          rawBytes,
        };
        const res = await runLiveOp("zuc256Mac", (op) => op.run(dataHex, params));
        const txt = typeof res === "string" ? res : (res?.text || "");
        if (mode === "verify") {
          const passed = /✓|通过|valid|pass/i.test(txt) && !/✗|无效|失败|fail|mismatch/i.test(txt);
          out.setResult(res, { state: passed ? "ok" : "error", badgeText: passed ? "ZUC-256-MAC Valid" : "ZUC-256-MAC Invalid" });
        } else {
          out.setResult(res, { badgeText: `ZUC-256-MAC-${zucTagBitsSel.value || "128"}` });
        }
        return;
      }

      const params = {
        key: cleanText(zucKeyIn.value),
        iv: cleanText(zucIvIn.value),
        h: cleanText(zucHIn.value),
        aad: cleanText(zucAadIn.value),
        tagBits: Number(zucTagBitsSel.value || 128),
        rawBytes,
      };
      if (zucTagIn.value.trim()) params.tag = cleanText(zucTagIn.value);
      if (alg === "zucMur") params.key2 = cleanText(zucKey2In.value);
      const res = await runLiveOp(alg, (op) => (action === "encrypt" ? op.encode("", params) : op.decode("", params)));
      out.setResult(res, { badgeText: `${alg.toUpperCase()} ${action === "encrypt" ? tr.t("encrypt") : tr.t("decrypt")}` });
    } catch (e) {
      out.setError(e);
    }
  }
  syncZucFields();

  const sm3Card = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("tag"), el("span", { text: "SM3 (GB/T 32905-2016)" }))),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", {
        type: "button", class: "gm-btn xs",
        onclick: () => { sm3EncSel.value = "utf8"; setFieldValue(sm3In, GM_STANDARD_VECTORS.sm3.abc.message); },
      }, "\"abc\" (App A.1)"),
      el("button", {
        type: "button", class: "gm-btn xs",
        onclick: () => { sm3EncSel.value = "utf8"; setFieldValue(sm3In, GM_STANDARD_VECTORS.sm3.abcd64.message); },
      }, "\"abcd\"*16 (App A.2)")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("输入编码", "Encoding"), control: sm3EncSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("压缩轮数 (标准=64)", "Rounds (std=64)"), control: sm3RoundsIn, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("输入消息", "Input Message"), control: sm3In, counterEnc: () => sm3EncSel.value, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "sm3-run", onclick: runSm3 }, msym("bolt"), el("span", { text: tr.pair("计算 SM3 摘要", "Compute SM3") }))
    )
  );

  const sm4Card = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("grid_view"), el("span", { text: "SM4 (GB/T 32907 / RFC 8998)" })),
      el("button", { type: "button", class: "gm-btn sm tonal", "data-gm-action": "sm4-trace", onclick: openSm4Trace }, msym("layers"), el("span", { text: tr.t("traceStep") }))
    ),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm4("ecb") }, "ECB App A.1"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm4("cbc") }, "CBC"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm4("gcm") }, "GCM RFC 8998"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm4("ccm") }, "CCM RFC 8998")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("工作模式", "Mode"), control: sm4ModeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("填充方案", "Padding"), control: sm4PadSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("密钥编码", "Key Encoding"), control: sm4KeyEncSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("输入编码", "Input Encoding"), control: sm4InEncSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("输出编码", "Output Encoding"), control: sm4OutEncSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("密钥 Key", "Key"), control: sm4KeyIn, counterEnc: () => sm4KeyEncSel.value, tr }),
      makeField({ label: "IV / Nonce (Hex)", control: sm4IvIn, counterEnc: "hex", tr }),
      makeField({ label: "AAD (Hex)", control: sm4AadIn, counterEnc: "hex", tr })
    ),
    makeField({ label: tr.pair("加解密数据", "Plaintext / Ciphertext"), control: sm4DataIn, counterEnc: () => sm4InEncSel.value, wide: true, tr }),
    el(
      "div",
      { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "sm4-enc", onclick: () => runSm4("encrypt") }, msym("lock"), el("span", { text: tr.t("encrypt") })),
      el("button", { type: "button", class: "gm-btn", "data-gm-action": "sm4-dec", onclick: () => runSm4("decrypt") }, msym("key"), el("span", { text: tr.t("decrypt") }))
    )
  );

  const zucCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("waves"), el("span", { text: "ZUC / 128-EEA3 / 128-EIA3 / ZUC-256 / GXM / MUR" }))),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("zuc128") }, "ZUC-128"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("eea3") }, "128-EEA3"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("eia3") }, "128-EIA3"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("zuc256") }, "ZUC-256"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("zuc256Mac") }, "ZUC-256-MAC"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("zucGxm") }, "ZUC-GXM"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillZuc("zucMur") }, "ZUC-MUR")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("ZUC 算法", "Algorithm"), control: zucAlgSel, cleanMode: false, tr }),
      makeField({ label: "Key (Hex)", control: zucKeyIn, counterEnc: "hex", tr })
    ),
    zucDynamicBox,
    makeField({ label: tr.pair("输入数据 (Hex)", "Input Data (Hex)"), control: zucDataIn, counterEnc: "hex", wide: true, tr }),
    zucActionRow
  );

  host.append(el("div", { class: "gm-two-col" }, el("div", { class: "gm-stage" }, sm3Card, sm4Card, zucCard), out.card));
  return () => out.clearBlobs();
}

function buildSm9Panel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("SM9 运算输出", "SM9 Output"));
  const modeSel = el("select", { class: "gm-select" },
    el("option", { value: "sign" }, tr.pair("标识签名 (sm9Sign)", "IBS Sign")),
    el("option", { value: "verify" }, tr.pair("标识验签 (sm9Verify)", "IBS Verify")),
    el("option", { value: "encrypt" }, tr.pair("标识加密 (sm9Cipher)", "IBE Encrypt")),
    el("option", { value: "decrypt" }, tr.pair("标识解密 (sm9Cipher)", "IBE Decrypt")),
    el("option", { value: "encap" }, tr.pair("密钥封装 (sm9KeyEncaps)", "KEM Encapsulate")),
    el("option", { value: "decap" }, tr.pair("密钥解封 (sm9KeyEncaps)", "KEM Decapsulate")),
    el("option", { value: "kex" }, tr.pair("密钥交换 (sm9KeyExchange)", "Key Exchange")),
    el("option", { value: "keygen" }, tr.pair("KGC 密钥生成 (sm9KeyGen)", "KGC KeyGen"))
  );
  const uidIn = el("input", { class: "gm-input", type: "text", value: "Alice" });
  const idBIn = el("input", { class: "gm-input", type: "text", value: "Bob" });
  const hidIn = el("input", { class: "gm-input mono", type: "text", value: "01" });
  const masterPubIn = el("textarea", { class: "gm-textarea mono", placeholder: "Ppub_s (129B hex) / Ppub_e (65B hex)" });
  const userPrivIn = el("textarea", { class: "gm-textarea mono", placeholder: "ds (65B hex) / de (129B hex)" });
  const privBIn = el("textarea", { class: "gm-textarea mono", placeholder: "KEX responder privB (129B hex)" });
  const fixedRIn = el("input", { class: "gm-input mono", type: "text", placeholder: tr.pair("可选固定 r (Hex)", "Optional fixed r (Hex)") });
  const fixedRBIn = el("input", { class: "gm-input mono", type: "text", placeholder: tr.pair("可选 KEX rB (Hex)", "Optional KEX rB (Hex)") });
  const sigHIn = el("input", { class: "gm-input mono", type: "text", placeholder: "h (32B hex)" });
  const sigSIn = el("input", { class: "gm-input mono", type: "text", placeholder: "S (65B hex)" });
  const dataIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("消息或密文/封装 C…", "Message / Cipher / Encap C…") });
  const dataEncSel = el("select", { class: "gm-select" },
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "base64" }, "Base64")
  );

  function fillSm9(kind) {
    const v = GM_STANDARD_VECTORS.sm9[kind];
    if (!v) return;
    if (kind === "sign") {
      modeSel.value = "sign";
      setFieldValue(masterPubIn, v.masterPub);
      setFieldValue(userPrivIn, v.userPriv);
      setFieldValue(uidIn, v.uid);
      setFieldValue(hidIn, v.hid);
      setFieldValue(fixedRIn, v.fixedR);
      dataEncSel.value = "utf8";
      setFieldValue(dataIn, v.message);
      setFieldValue(sigHIn, v.expectedH);
      setFieldValue(sigSIn, v.expectedS);
    } else if (kind === "encrypt") {
      modeSel.value = "encrypt";
      setFieldValue(masterPubIn, v.masterPub);
      setFieldValue(userPrivIn, v.userPriv);
      setFieldValue(uidIn, v.uid);
      setFieldValue(hidIn, v.hid);
      setFieldValue(fixedRIn, v.fixedR);
      dataEncSel.value = "utf8";
      setFieldValue(dataIn, v.message);
    } else if (kind === "kem") {
      modeSel.value = "encap";
      setFieldValue(masterPubIn, v.masterPub);
      setFieldValue(userPrivIn, v.userPriv);
      setFieldValue(uidIn, v.uid);
      setFieldValue(hidIn, v.hid);
      setFieldValue(fixedRIn, v.fixedR);
    } else if (kind === "kex") {
      modeSel.value = "kex";
      setFieldValue(masterPubIn, v.masterPub);
      setFieldValue(userPrivIn, v.privA);
      setFieldValue(privBIn, v.privB);
      setFieldValue(uidIn, v.idA);
      setFieldValue(idBIn, v.idB);
      setFieldValue(hidIn, v.hid);
      setFieldValue(fixedRIn, v.fixedRA);
      setFieldValue(fixedRBIn, v.fixedRB);
    }
    showToast(`${tr.pair("已填入", "Loaded")}: ${tr.zh ? v.labelZh : v.labelEn}`);
  }

  async function runSm9() {
    const m = modeSel.value;
    try {
      if (m === "keygen") {
        const res = await runLiveOp("sm9KeyGen", (op) => op.run("", { uid: uidIn.value || "Alice" }));
        out.setResult(res, { badgeText: "SM9 KGC KeyGen" });
      } else if (m === "sign") {
        const res = await runLiveOp("sm9Sign", (op) =>
          op.run(dataIn.value, {
            masterPub: cleanText(masterPubIn.value),
            userPriv: cleanText(userPrivIn.value),
            uid: uidIn.value,
            hid: cleanText(hidIn.value) || "01",
            fixedR: cleanText(fixedRIn.value),
            dataEnc: dataEncSel.value,
          })
        );
        const hm = String(res).match(/\bh\s*=\s*([0-9a-fA-F]{64})/i);
        const sm = String(res).match(/\bS\s*=\s*([0-9a-fA-F]{130})/i);
        if (hm) setFieldValue(sigHIn, hm[1]);
        if (sm) setFieldValue(sigSIn, sm[1]);
        out.setResult(res, { badgeText: "SM9 Sign" });
      } else if (m === "verify") {
        const res = await runLiveOp("sm9Verify", (op) =>
          op.run(dataIn.value, {
            masterPub: cleanText(masterPubIn.value),
            uid: uidIn.value,
            hid: cleanText(hidIn.value) || "01",
            sigH: cleanText(sigHIn.value),
            sigS: cleanText(sigSIn.value),
            dataEnc: dataEncSel.value,
          })
        );
        const passed = /✓|通过|valid/i.test(String(res)) && !/✗|无效|失败|failed/i.test(String(res));
        out.setResult(res, { state: passed ? "ok" : "error", badgeText: passed ? "SM9 Valid" : "SM9 Invalid" });
      } else if (m === "encrypt") {
        const res = await runLiveOp("sm9Cipher", (op) =>
          op.encode(dataIn.value, {
            masterPub: cleanText(masterPubIn.value),
            uid: uidIn.value,
            hid: cleanText(hidIn.value) || "03",
            fixedR: cleanText(fixedRIn.value),
            dataEnc: dataEncSel.value,
            outEnc: "hex",
          })
        );
        out.setResult(res, { badgeText: "SM9 Encrypt" });
      } else if (m === "decrypt") {
        const res = await runLiveOp("sm9Cipher", (op) =>
          op.decode(cleanText(dataIn.value), {
            userPriv: cleanText(userPrivIn.value),
            uid: uidIn.value,
            dataEnc: "hex",
            outEnc: "utf8",
          })
        );
        out.setResult(res, { badgeText: "SM9 Decrypt" });
      } else if (m === "encap") {
        const res = await runLiveOp("sm9KeyEncaps", (op) =>
          op.encode("", {
            masterPub: cleanText(masterPubIn.value),
            uid: uidIn.value,
            hid: cleanText(hidIn.value) || "03",
            klen: 32,
            fixedR: cleanText(fixedRIn.value),
            outputFormat: "report",
          })
        );
        out.setResult(res, { badgeText: "SM9 KEM Encap" });
      } else if (m === "decap") {
        const res = await runLiveOp("sm9KeyEncaps", (op) =>
          op.decode(cleanText(dataIn.value), {
            userPriv: cleanText(userPrivIn.value),
            uid: uidIn.value,
            klen: 32,
            outputFormat: "report",
          })
        );
        out.setResult(res, { badgeText: "SM9 KEM Decap" });
      } else if (m === "kex") {
        const res = await runLiveOp("sm9KeyExchange", (op) =>
          op.run("", {
            masterPub: cleanText(masterPubIn.value),
            privA: cleanText(userPrivIn.value),
            privB: cleanText(privBIn.value),
            idA: uidIn.value || "Alice",
            idB: idBIn.value || "Bob",
            hid: cleanText(hidIn.value) || "03",
            klen: 16,
            fixedRA: cleanText(fixedRIn.value),
            fixedRB: cleanText(fixedRBIn.value),
            confirm: true,
            outputFormat: "report",
          })
        );
        out.setResult(res, { badgeText: "SM9 KEX" });
      }
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("fingerprint"), el("span", { text: "SM9 (GB/T 38635-2020)" }))),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm9("sign") }, "签名 App A"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm9("encrypt") }, "加密 App D"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm9("kem") }, "KEM 封装"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillSm9("kex") }, "密钥交换")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("操作模式", "Operation"), control: modeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("数据编码", "Input Encoding"), control: dataEncSel, cleanMode: false, tr }),
      makeField({ label: "ID (uid / idA)", control: uidIn, counterEnc: "utf8", tr }),
      makeField({ label: "ID_B (KEX)", control: idBIn, counterEnc: "utf8", tr }),
      makeField({ label: "hid (01=Sign, 03=Enc)", control: hidIn, counterEnc: "hex", tr }),
      makeField({ label: tr.pair("可选固定 r / rA", "Fixed r / rA"), control: fixedRIn, counterEnc: "hex", tr }),
      makeField({ label: tr.pair("可选固定 rB (KEX)", "Fixed rB (KEX)"), control: fixedRBIn, counterEnc: "hex", tr }),
      makeField({ label: tr.pair("主公钥 Ppub", "Master PubKey"), control: masterPubIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("用户私钥 dA / de", "User PrivKey"), control: userPrivIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("对方私钥 dB (KEX)", "Responder PrivKey"), control: privBIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("验签 h (32B Hex)", "Signature h"), control: sigHIn, counterEnc: "hex", tr }),
      makeField({ label: tr.pair("验签 S (65B Hex)", "Signature S"), control: sigSIn, counterEnc: "hex", tr })
    ),
    makeField({ label: tr.pair("消息 / 密文 / KEM C", "Message / Cipher / KEM C"), control: dataIn, counterEnc: () => dataEncSel.value, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "sm9-run", onclick: runSm9 }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

// ============================================================
// Section 2: 通用非对称与合规工具
// ============================================================

function buildAsymSection({ tr, registerCleanup }) {
  const wrap = el("div", { class: "gm-stage" });
  const stage = el("div", { class: "gm-stage" });
  let subCleanup = () => {};

  function renderSub(id) {
    subCleanup();
    stage.replaceChildren();
    if (id === "rsa") subCleanup = buildRsaPanel(stage, tr);
    else if (id === "ecc") subCleanup = buildEccSuitePanel(stage, tr);
    else if (id === "dh") subCleanup = buildClassicDhPanel(stage, tr);
    else if (id === "convert") subCleanup = buildKeyConvertPointPanel(stage, tr);
    else subCleanup = buildPadHashGuessPanel(stage, tr);
    enterSurface(stage, 6);
  }

  const subtabs = makeSubtabs(
    [
      { id: "rsa", label: "RSA", icon: "lock" },
      { id: "ecc", label: "ECC / EdDSA", icon: "hub" },
      { id: "dh", label: tr.pair("DH 协商", "Classic DH"), icon: "sync_alt" },
      { id: "convert", label: tr.pair("密钥点算", "Key & Point"), icon: "swap_horiz" },
      { id: "padhash", label: tr.pair("填充与哈希", "Pad & Hash"), icon: "tune" },
    ],
    "rsa",
    renderSub,
    "gm-sub-asym"
  );

  wrap.append(subtabs, stage);
  renderSub("rsa");
  registerCleanup(() => subCleanup());
  return wrap;
}

function buildRsaPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("RSA 运算输出", "RSA Output"));
  const actionSel = el("select", { class: "gm-select" },
    el("option", { value: "sign" }, tr.pair("RSA 签名 (PKCS#1 v1.5 / PSS / SM3withRSA)", "RSA Sign (incl. SM3withRSA)")),
    el("option", { value: "verify" }, tr.pair("RSA 验签 (PKCS#1 v1.5 / PSS / SM3withRSA)", "RSA Verify")),
    el("option", { value: "oaepEnc" }, tr.pair("RSA-OAEP 公钥加密", "RSA-OAEP Encrypt")),
    el("option", { value: "oaepDec" }, tr.pair("RSA-OAEP 私钥解密", "RSA-OAEP Decrypt")),
    el("option", { value: "rawEnc" }, tr.pair("裸 RSA 模幂加密 (m^e mod n)", "Textbook RSA Encrypt")),
    el("option", { value: "rawDec" }, tr.pair("裸 RSA 模幂解密 (c^d mod n)", "Textbook RSA Decrypt")),
    el("option", { value: "keygen" }, tr.pair("生成 RSA 密钥对 (1024/2048/3072/4096)", "Generate RSA KeyPair"))
  );
  const hashSel = el("select", { class: "gm-select" },
    el("option", { value: "sha256" }, "SHA-256"),
    el("option", { value: "sm3_gmt" }, `SM3withRSA (${SM3_DIGEST_INFO_OIDS.gmt_sm3.oid})`),
    el("option", { value: "sm3_openssl" }, `SM3withRSA (${SM3_DIGEST_INFO_OIDS.openssl_sm3rsa.oid})`),
    el("option", { value: "sha384" }, "SHA-384"),
    el("option", { value: "sha512" }, "SHA-512"),
    el("option", { value: "sha1" }, "SHA-1")
  );
  const padModeSel = el("select", { class: "gm-select" },
    el("option", { value: "pkcs1v15" }, "PKCS#1 v1.5"),
    el("option", { value: "pss" }, "RSA-PSS")
  );
  const bitsSel = el("select", { class: "gm-select" },
    el("option", { value: "2048" }, "2048 bit"),
    el("option", { value: "1024" }, "1024 bit"),
    el("option", { value: "3072" }, "3072 bit"),
    el("option", { value: "4096" }, "4096 bit")
  );
  const nIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Modulus n (dec)" });
  const eIn = el("input", { class: "gm-input mono", type: "text", value: "65537" });
  const dIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Private exponent d (dec)" });
  const pubPemIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN PUBLIC KEY-----" });
  const privPemIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN PRIVATE KEY-----" });
  const sigIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Signature Hex" });
  const dataIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("待签名/加密数据…", "Message or Ciphertext…") });

  const certSummary = el("div", { class: "gm-cert-summary", hidden: true });
  const certUp = makeCertUploadControl({
    tr,
    summaryEl: certSummary,
    onExtracted(info) {
      if (info.alg === "rsa") {
        setFieldValue(pubPemIn, info.publicKeyPem);
        setFieldValue(nIn, info.modulusDec);
        setFieldValue(eIn, info.exponentDec);
      } else {
        showToast(tr.pair(`提取结果为 ${info.alg.toUpperCase()}，请切换到 ECDSA/EdDSA 或 SM2`, `Extracted ${info.alg.toUpperCase()} key`));
      }
    },
  });

  function fillRsaVec(kind) {
    if (kind === "rsa2048") {
      const v = GM_STANDARD_VECTORS.rsa.signEnc2048;
      actionSel.value = "sign";
      hashSel.value = "sha256";
      padModeSel.value = "pkcs1v15";
      setFieldValue(pubPemIn, v.pubPem);
      setFieldValue(privPemIn, v.privPem);
      setFieldValue(nIn, v.nDec);
      setFieldValue(eIn, v.eDec);
      setFieldValue(dIn, v.dDec);
      setFieldValue(dataIn, v.message);
      setFieldValue(sigIn, v.expectedSigSha256Hex);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    } else {
      const v = GM_STANDARD_VECTORS.rsa.textbookDemo;
      actionSel.value = "rawEnc";
      setFieldValue(nIn, v.n);
      setFieldValue(eIn, v.e);
      setFieldValue(dIn, v.d);
      setFieldValue(dataIn, v.messageDec);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    }
  }

  async function runRsa() {
    const act = actionSel.value;
    try {
      if (act === "keygen") {
        const res = await runLiveOp("rsaGenKeyPair", (op) =>
          op.run("", { bits: bitsSel.value, e: cleanText(eIn.value) || "65537", pemType: "pkcs8", dlFormat: "pem" })
        );
        const unwrapped = typeof res === "string" ? { text: res, files: [] } : res;
        const pubFile = unwrapped.files?.find((f) => /pub/i.test(f.name));
        const privFile = unwrapped.files?.find((f) => /priv/i.test(f.name));
        if (pubFile) setFieldValue(pubPemIn, TD_UTF8.decode(pubFile.bytes));
        if (privFile) setFieldValue(privPemIn, TD_UTF8.decode(privFile.bytes));
        out.setResult(res, { badgeText: `RSA-${bitsSel.value}` });
        return;
      }

      if (act === "sign") {
        if (hashSel.value.startsWith("sm3_")) {
          await ensureOp("sm3");
          await ensureSmModuleReady();
          const variant = hashSel.value === "sm3_openssl" ? "openssl_sm3rsa" : "gmt_sm3";
          const res = rsaSm3Sign({
            msgBytes: TE.encode(dataIn.value),
            privPem: privPemIn.value.trim() || undefined,
            n: cleanText(nIn.value),
            d: cleanText(dIn.value),
            oidVariant: variant,
          });
          setFieldValue(sigIn, res.sigHex);
          out.setResult([
            `=== SM3withRSA (EMSA-PKCS1-v1_5, ${res.modBits} bit) ===`,
            `DigestInfo OID = ${res.oid}`,
            `SM3(M)         = ${res.mHashHex}`,
            `Signature Hex  = ${res.sigHex}`,
          ].join("\n"), { badgeText: "SM3withRSA" });
          return;
        }
        const usePem = Boolean(privPemIn.value.trim());
        const res = await runLiveOp("rsaSign", (op) =>
          op.run(dataIn.value, {
            mode: padModeSel.value,
            hash: hashSel.value,
            keyEnc: usePem ? "pem" : "dec",
            privPem: privPemIn.value,
            n: cleanText(nIn.value),
            d: cleanText(dIn.value),
            saltLen: "hlen",
          })
        );
        const txt = typeof res === "string" ? res : (res?.text || "");
        const hm = txt.match(/([0-9a-fA-F]{128,})/);
        if (hm) setFieldValue(sigIn, hm[1]);
        out.setResult(res, { badgeText: `RSA Sign (${hashSel.value})` });
        return;
      }

      if (act === "verify") {
        if (hashSel.value.startsWith("sm3_")) {
          await ensureOp("sm3");
          await ensureSmModuleReady();
          const r = rsaSm3Verify({
            msgBytes: TE.encode(dataIn.value),
            sigHex: cleanText(sigIn.value),
            pubPem: pubPemIn.value.trim() || undefined,
            n: cleanText(nIn.value),
            e: cleanText(eIn.value) || "65537",
          });
          out.setResult([
            "=== SM3withRSA 验签 ===",
            `SM3(M)      = ${r.mHashHex}`,
            `Matched OID = ${r.matchedOid || "-"}`,
            `Result      = ${r.reason}`,
          ].join("\n"), { state: r.ok ? "ok" : "error", badgeText: r.ok ? "Valid" : "Invalid" });
          return;
        }
        const usePem = Boolean(pubPemIn.value.trim());
        const res = await runLiveOp("rsaVerify", (op) =>
          op.run(dataIn.value, {
            mode: padModeSel.value,
            hash: hashSel.value,
            sigEnc: "hex",
            sig: cleanText(sigIn.value),
            keyEnc: usePem ? "pem" : "dec",
            pubPem: pubPemIn.value,
            n: cleanText(nIn.value),
            e: cleanText(eIn.value) || "65537",
            saltLen: "auto",
          })
        );
        const passed = /✓|通过|valid/i.test(String(res)) && !/✗|无效|失败|failed/i.test(String(res));
        out.setResult(res, { state: passed ? "ok" : "error", badgeText: passed ? "Valid" : "Invalid" });
        return;
      }

      if (act === "oaepEnc" || act === "oaepDec") {
        const opId = act === "oaepEnc" ? "rsaOaepEnc" : "rsaOaepDec";
        const usePem = Boolean((act === "oaepEnc" ? pubPemIn.value : privPemIn.value).trim());
        const res = await runLiveOp(opId, (op) =>
          op.run(dataIn.value, {
            hash: hashSel.value === "sha1" ? "sha1" : "sha256",
            keyEnc: usePem ? "pem" : "dec",
            pem: act === "oaepEnc" ? pubPemIn.value : privPemIn.value,
            n: cleanText(nIn.value),
            e: cleanText(eIn.value) || "65537",
            d: cleanText(dIn.value),
          })
        );
        out.setResult(res, { badgeText: act === "oaepEnc" ? "RSA-OAEP Enc" : "RSA-OAEP Dec" });
        return;
      }

      const res = await runLiveOp("rsa", (op) =>
        (act === "rawEnc" ? op.encode : op.decode)(cleanText(dataIn.value), {
          n: cleanText(nIn.value),
          e: cleanText(eIn.value) || "65537",
          d: cleanText(dIn.value),
          dataEnc: "dec",
          outEnc: "dec",
        })
      );
      out.setResult(res, { badgeText: act === "rawEnc" ? "RSA ModPow Enc" : "RSA ModPow Dec" });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("lock"), el("span", { text: "RSA Workbench" })),
      el("div", { class: "gm-bar-row" }, certUp.btn, certUp.fileIn)
    ),
    certSummary,
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillRsaVec("rsa2048") }, "RSA-2048 PEM 向量"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillRsaVec("demo") }, "p=61,q=53 教材示例")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("操作", "Action"), control: actionSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("摘要算法", "Digest"), control: hashSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("签名填充", "Padding"), control: padModeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("生成位长", "KeyGen Bits"), control: bitsSel, cleanMode: false, tr }),
      makeField({ label: "n (Decimal)", control: nIn, counterEnc: "dec", tr }),
      makeField({ label: "e", control: eIn, counterEnc: "dec", tr }),
      makeField({ label: "d (Decimal)", control: dIn, counterEnc: "dec", wide: true, tr }),
      makeField({ label: tr.pair("公钥 PEM (SPKI)", "Public PEM"), control: pubPemIn, cleanMode: "pem", wide: true, tr }),
      makeField({ label: tr.pair("私钥 PEM (PKCS#8/#1)", "Private PEM"), control: privPemIn, cleanMode: "pem", wide: true, tr }),
      makeField({ label: tr.pair("签名 Hex", "Signature Hex"), control: sigIn, counterEnc: "hex", wide: true, tr })
    ),
    makeField({ label: tr.pair("消息 / 密文", "Message / Cipher"), control: dataIn, counterEnc: "utf8", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", onclick: runRsa }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildEccSuitePanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("ECC / EdDSA / DSA 输出", "ECC / EdDSA / DSA Output"));
  const familySel = el("select", { class: "gm-select" },
    el("option", { value: "ecdsaKeyGen" }, "ECDSA 密钥生成 (ecdsaKeyGen)"),
    el("option", { value: "ecdsaSign" }, "ECDSA 签名 (ecdsaSign / RFC 6979)"),
    el("option", { value: "ecdsaVerify" }, "ECDSA 验签 (ecdsaVerify)"),
    el("option", { value: "ecdhP" }, "ECDH P-曲线 / secp256k1 协商 (ecdhP)"),
    el("option", { value: "ed25519KeyGen" }, "Ed25519 密钥生成"),
    el("option", { value: "ed25519Sign" }, "Ed25519 签名"),
    el("option", { value: "ed25519Verify" }, "Ed25519 验签"),
    el("option", { value: "ed448Sign" }, "Ed448 签名"),
    el("option", { value: "ed448Verify" }, "Ed448 验签"),
    el("option", { value: "x448Shared" }, "X448 共享密钥"),
    el("option", { value: "dsaParamGen" }, "DSA 参数与密钥生成 (FIPS 186-5)"),
    el("option", { value: "dsaSign" }, "DSA 签名"),
    el("option", { value: "dsaVerify" }, "DSA 验签")
  );
  const curveSel = el("select", { class: "gm-select" },
    el("option", { value: "p256" }, "P-256 (secp256r1)"),
    el("option", { value: "secp256k1" }, "secp256k1"),
    el("option", { value: "p384" }, "P-384 (secp384r1)"),
    el("option", { value: "p521" }, "P-521 (secp521r1)")
  );
  const hashSel = el("select", { class: "gm-select" },
    el("option", { value: "sha256" }, "SHA-256"),
    el("option", { value: "sha384" }, "SHA-384"),
    el("option", { value: "sha512" }, "SHA-512"),
    el("option", { value: "sha1" }, "SHA-1")
  );
  const privIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Private key d / seed (Hex)" });
  const pubIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Public key Q / peerPub (04... Hex)" });
  const sigIn = el("input", { class: "gm-input mono", type: "text", placeholder: "Signature Hex (DER / raw)" });
  const dsaParamsIn = el("input", { class: "gm-input mono", type: "text", value: "283,47,60", placeholder: "DSA p,q,g (comma separated)" });
  const msgIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("消息文本或整数 H(m)…", "Message…") });

  const certSummary = el("div", { class: "gm-cert-summary", hidden: true });
  const certUp = makeCertUploadControl({
    tr,
    summaryEl: certSummary,
    onExtracted(info) {
      if (info.alg === "ecdsa" && ["p256", "p384", "p521", "secp256k1"].includes(info.curve)) {
        curveSel.value = info.curve;
        setFieldValue(pubIn, info.publicKeyHex);
      } else if (info.alg === "ed25519") {
        familySel.value = "ed25519Verify";
        setFieldValue(pubIn, info.publicKeyHex);
      } else {
        showToast(tr.pair(`提取结果为 ${info.alg.toUpperCase()} (${info.curve || "-"})`, `Extracted ${info.alg.toUpperCase()}`));
      }
    },
  });

  function fillEccVec(kind) {
    if (kind === "p256") {
      const v = GM_STANDARD_VECTORS.ecdsa.p256;
      familySel.value = "ecdsaSign";
      curveSel.value = v.curve;
      hashSel.value = v.hash;
      setFieldValue(privIn, v.privHex);
      setFieldValue(pubIn, v.pubUncompressedHex);
      setFieldValue(sigIn, v.expectedDerHex);
      setFieldValue(msgIn, v.message);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    } else {
      const v = GM_STANDARD_VECTORS.ecdsa.ed25519;
      familySel.value = "ed25519Sign";
      setFieldValue(privIn, v.privHex);
      setFieldValue(pubIn, v.pubHex);
      setFieldValue(sigIn, v.expectedSigHex);
      setFieldValue(msgIn, v.message);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    }
  }

  async function runEcc() {
    const id = familySel.value;
    try {
      const [pStr, qStr, gStr] = cleanText(dsaParamsIn.value).split(",");
      let res;
      if (id === "ecdsaKeyGen") {
        res = await runLiveOp(id, (op) => op.run("", { curve: curveSel.value, pubFormat: "uncompressed", outputFormat: "report" }));
      } else if (id === "ecdsaSign") {
        res = await runLiveOp(id, (op) => op.run(msgIn.value, { curve: curveSel.value, hash: hashSel.value, kMode: "rfc6979", msgFormat: "text", d: cleanText(privIn.value) }));
      } else if (id === "ecdsaVerify") {
        res = await runLiveOp(id, (op) => op.run(msgIn.value, { curve: curveSel.value, hash: hashSel.value, pub: cleanText(pubIn.value), msgFormat: "text", sig: cleanText(sigIn.value) }));
      } else if (id === "ecdhP") {
        res = await runLiveOp(id, (op) => op.run("", { curve: curveSel.value, priv: cleanText(privIn.value), peerPub: cleanText(pubIn.value), mode: "single" }));
      } else if (id === "ed25519KeyGen") {
        res = await runLiveOp(id, (op) => op.run("", { priv: cleanText(privIn.value) }));
      } else if (id === "ed25519Sign" || id === "ed448Sign") {
        res = await runLiveOp(id, (op) => op.run(msgIn.value, { priv: cleanText(privIn.value) }));
      } else if (id === "ed25519Verify" || id === "ed448Verify") {
        res = await runLiveOp(id, (op) => op.run(msgIn.value, { pub: cleanText(pubIn.value), sig: cleanText(sigIn.value) }));
      } else if (id === "x448Shared") {
        res = await runLiveOp(id, (op) => op.run("", { mode: "shared_priv_pub", priv: cleanText(privIn.value), pub: cleanText(pubIn.value) }));
      } else if (id === "dsaParamGen") {
        res = await runLiveOp(id, (op) => op.run("", { ln: "2048/256" }));
      } else if (id === "dsaSign") {
        res = await runLiveOp(id, (op) => op.run(msgIn.value || "123", { hashMode: "sha1", p: pStr || "283", q: qStr || "47", g: gStr || "60", x: cleanText(privIn.value) || "24" }));
      } else {
        const [r, s] = cleanText(sigIn.value).split(/[,:;]/);
        res = await runLiveOp(id, (op) => op.run(msgIn.value || "123", { hashMode: "sha1", p: pStr || "283", q: qStr || "47", g: gStr || "60", y: cleanText(pubIn.value), r: r || "", s: s || "" }));
      }
      out.setResult(res, { badgeText: id });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("hub"), el("span", { text: "ECDSA / ECDH / EdDSA / DSA" })),
      el("div", { class: "gm-bar-row" }, certUp.btn, certUp.fileIn)
    ),
    certSummary,
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillEccVec("p256") }, "ECDSA P-256 RFC 6979"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillEccVec("ed25519") }, "Ed25519 RFC 8032")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("算子", "Operation"), control: familySel, cleanMode: false, tr }),
      makeField({ label: tr.pair("曲线 (ECDSA/ECDH)", "Curve"), control: curveSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("摘要 (ECDSA)", "Hash"), control: hashSel, cleanMode: false, tr }),
      makeField({ label: "DSA p,q,g", control: dsaParamsIn, tr }),
      makeField({ label: tr.pair("私钥 d / seed (Hex)", "Private Key"), control: privIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("公钥 Q / 对方公钥 (Hex)", "Public Key"), control: pubIn, counterEnc: "hex", wide: true, tr }),
      makeField({ label: tr.pair("签名 Hex / r,s", "Signature"), control: sigIn, counterEnc: "hex", wide: true, tr })
    ),
    makeField({ label: tr.pair("消息文本", "Message"), control: msgIn, counterEnc: "utf8", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", onclick: runEcc }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildClassicDhPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("经典 DH 协商输出", "Classic DH Output"));
  const groupSel = el("select", { class: "gm-select", "data-gm-dh-group": "1" },
    ...Object.entries(DH_GROUPS).map(([id, g]) => el("option", { value: id }, tr.zh ? g.nameZh : g.nameEn))
  );
  groupSel.value = "modp2048";

  const modeSel = el("select", { class: "gm-select", "data-gm-dh-mode": "1" },
    el("option", { value: "deriveShared" }, tr.pair("派生共享密钥 S = Y_peer^x mod p", "Derive Shared Secret")),
    el("option", { value: "keygen" }, tr.pair("生成随机密钥对 (x, Y)", "Generate KeyPair")),
    el("option", { value: "computePub" }, tr.pair("由私钥重算公钥 Y = g^x mod p", "Compute Public Key")),
    el("option", { value: "verifyParams" }, tr.pair("校验群参数与公钥范围", "Verify Group & Public Key"))
  );
  const formatSel = el("select", { class: "gm-select" },
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "dec" }, "Decimal"),
    el("option", { value: "base64" }, "Base64")
  );
  const customPIn = el("textarea", { class: "gm-textarea mono", placeholder: "Custom prime p (hex/dec)" });
  const customGIn = el("input", { class: "gm-input mono", type: "text", value: "2", placeholder: "Generator g" });
  const privIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("本方私钥 x", "Local private key x") });
  const peerPubIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("对端公钥 Y_peer", "Peer public key Y_peer") });
  const customBox = el("div", { class: "gm-form-grid", hidden: true },
    makeField({ label: tr.pair("自定义素数 p", "Custom Prime p"), control: customPIn, wide: true, tr }),
    makeField({ label: tr.pair("生成元 g", "Generator g"), control: customGIn, tr })
  );

  function syncGroupVis(animate = false) {
    const show = groupSel.value === "custom";
    if (animate && customBox.isConnected) setDisclosure(customBox, show);
    else customBox.hidden = !show;
  }
  groupSel.addEventListener("change", () => syncGroupVis(true));

  function fillDh(kind) {
    if (kind === "modp2048") {
      const v = GM_STANDARD_VECTORS.classicDh.modp2048;
      groupSel.value = v.group;
      syncGroupVis();
      modeSel.value = "deriveShared";
      formatSel.value = "hex";
      setFieldValue(privIn, v.privA);
      setFieldValue(peerPubIn, v.pubB);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    } else {
      const v = GM_STANDARD_VECTORS.classicDh.customDemo;
      groupSel.value = "custom";
      syncGroupVis();
      modeSel.value = "deriveShared";
      formatSel.value = "dec";
      setFieldValue(customPIn, v.p);
      setFieldValue(customGIn, v.g);
      setFieldValue(privIn, v.privA);
      setFieldValue(peerPubIn, v.pubB);
      showToast(tr.zh ? v.labelZh : v.labelEn);
    }
  }

  function runDh() {
    try {
      const dhOp = getOp("classicDh");
      if (!dhOp) throw new Error("classicDh op not registered");
      const mode = modeSel.value;
      const fmt = formatSel.value;
      const res = dhOp.run("", {
        mode,
        group: groupSel.value,
        p: customPIn.value,
        g: customGIn.value,
        privKey: privIn.value,
        peerPub: peerPubIn.value,
        inEnc: fmt,
        outEnc: fmt,
      });
      const text = typeof res === "string" ? res : (res?.text || "");
      if (mode === "keygen") {
        const pm = text.match(/^Private x\s*:\s*(.+)$/m);
        if (pm) setFieldValue(privIn, pm[1].trim());
      }
      if (mode === "verifyParams") {
        const ok = /Verdict\s*:\s*PASS/.test(text);
        out.setResult(text, { state: ok ? "ok" : "error", badgeText: ok ? "DH Valid" : "DH Invalid" });
        return;
      }
      out.setResult(text, { badgeText: `${groupSel.value} (${fmt})` });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("sync_alt"), el("span", { text: "Classic Diffie-Hellman (RFC 3526 / FFC)" }))),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: `${tr.t("pasteVec")}:` }),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillDh("modp2048") }, "RFC 3526 Group 14 (2048-bit)"),
      el("button", { type: "button", class: "gm-btn xs", onclick: () => fillDh("demo") }, "p=23, g=5")
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("MODP 群", "Group"), control: groupSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("操作模式", "Mode"), control: modeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("输入/输出格式", "Format"), control: formatSel, cleanMode: false, tr })
    ),
    customBox,
    makeField({ label: tr.pair("本方私钥 x", "Local Private Key x"), control: privIn, counterEnc: () => formatSel.value, wide: true, tr }),
    makeField({ label: tr.pair("对端/待验公钥 Y_peer", "Peer Public Key"), control: peerPubIn, counterEnc: () => formatSel.value, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "dh-run", onclick: runDh }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildKeyConvertPointPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("转换与点计算结果", "Result"));
  const keyIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN PUBLIC KEY----- / DER Hex / JWK JSON / Raw Hex" });
  const targetFmtSel = el("select", { class: "gm-select" },
    el("option", { value: "pem" }, "PEM (RFC 7468)"),
    el("option", { value: "der_hex" }, "DER Hex"),
    el("option", { value: "der_base64" }, "DER Base64"),
    el("option", { value: "jwk" }, "JWK JSON"),
    el("option", { value: "raw_hex" }, "Raw Hex")
  );
  const structSel = el("select", { class: "gm-select" },
    el("option", { value: "auto" }, "auto (PKCS#8 / SPKI)"),
    el("option", { value: "spki" }, "spki (Extract Public Key)"),
    el("option", { value: "pkcs8" }, "pkcs8"),
    el("option", { value: "pkcs1" }, "pkcs1"),
    el("option", { value: "sec1" }, "sec1")
  );

  const ptIn = el("input", { class: "gm-input mono", type: "text", value: GM_STANDARD_VECTORS.sm2.sign.pubX ? `04${GM_STANDARD_VECTORS.sm2.sign.pubX}${GM_STANDARD_VECTORS.sm2.sign.pubY}` : "" });
  const eccCurveSel = el("select", { class: "gm-select" },
    el("option", { value: "sm2p256v1" }, "sm2p256v1"),
    el("option", { value: "p256" }, "p256"),
    el("option", { value: "secp256k1" }, "secp256k1"),
    el("option", { value: "p384" }, "p384"),
    el("option", { value: "p521" }, "p521")
  );
  const eccOpSel = el("select", { class: "gm-select" },
    el("option", { value: "compress" }, tr.pair("点压缩 (eccPointCompress)", "Compress Point")),
    el("option", { value: "decompress" }, tr.pair("点解压 (eccPointCompress)", "Decompress Point")),
    el("option", { value: "mul" }, tr.pair("标量乘 k·P (eccCalc)", "Scalar Mul k*P")),
    el("option", { value: "add" }, tr.pair("点加 P+Q (eccCalc)", "Point Add P+Q"))
  );
  const scalarKIn = el("input", { class: "gm-input mono", type: "text", value: "2" });

  const convCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("swap_horiz"), el("span", { text: tr.pair("密钥格式互转 (PEM/DER/JWK/Raw)", "Key Format Converter") }))),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("目标格式", "Target Format"), control: targetFmtSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("结构语义", "Key Structure"), control: structSel, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("输入密钥或 X.509 证书", "Input Key / Certificate"), control: keyIn, counterEnc: "utf8", cleanMode: "pem", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", {
        type: "button", class: "gm-btn primary",
        onclick: async () => {
          try {
            const res = await runLiveOp("keyFormatConvert", (op) =>
              op.run(keyIn.value, { targetFormat: targetFmtSel.value, keyStructure: structSel.value, ecCurve: "auto", rawKeyKind: "auto", outputMode: "report" })
            );
            out.setResult(res, { badgeText: targetFmtSel.value.toUpperCase() });
          } catch (e) {
            out.setError(e);
          }
        },
      }, msym("bolt"), el("span", { text: tr.pair("转换密钥格式", "Convert Key") }))
    )
  );

  const eccCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("calculate"), el("span", { text: tr.pair("ECC 点压缩与曲线运算", "ECC Point & Math") }))),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("运算", "Op"), control: eccOpSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("曲线", "Curve"), control: eccCurveSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("标量 k (用于 k·P)", "Scalar k"), control: scalarKIn, counterEnc: "dec", tr })
    ),
    makeField({ label: tr.pair("点 P (04||x||y / 02.. / x,y / G)", "Point P"), control: ptIn, counterEnc: "hex", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", {
        type: "button", class: "gm-btn tonal",
        onclick: async () => {
          try {
            const opName = eccOpSel.value;
            let res;
            if (opName === "compress" || opName === "decompress") {
              res = await runLiveOp("eccPointCompress", (op) =>
                (opName === "compress" ? op.encode : op.decode)(cleanText(ptIn.value), { curve: eccCurveSel.value, outputFormat: "report" })
              );
            } else {
              res = await runLiveOp("eccCalc", (op) =>
                op.run("", { op: opName, curve: eccCurveSel.value, P: cleanText(ptIn.value) || "G", Q: "G", k: cleanText(scalarKIn.value) || "2" })
              );
            }
            out.setResult(res, { badgeText: eccCurveSel.value });
          } catch (e) {
            out.setError(e);
          }
        },
      }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, el("div", { class: "gm-stage" }, convCard, eccCard), out.card));
  return () => out.clearBlobs();
}

function buildPadHashGuessPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("填充与哈希猜测输出", "Padding & Hash Guess Output"));
  const schemeSel = el("select", { class: "gm-select" },
    el("option", { value: "pkcs7" }, "PKCS#7"),
    el("option", { value: "iso7816_4" }, "ISO/IEC 7816-4 (0x80+0x00)"),
    el("option", { value: "ansix923" }, "ANSI X9.23"),
    el("option", { value: "iso10126" }, "ISO 10126"),
    el("option", { value: "zero" }, "Zero Padding")
  );
  const blockSizeIn = makeNumberControl({ value: "16", min: 2, max: 256, step: 1 });
  const padInEncSel = el("select", { class: "gm-select" },
    el("option", { value: "utf8" }, "UTF-8"),
    el("option", { value: "hex" }, "Hex"),
    el("option", { value: "base64" }, "Base64")
  );
  const padDataIn = el("textarea", { class: "gm-textarea mono", value: "hello world" });

  const targetHashIn = el("input", { class: "gm-input mono", type: "text", value: GM_STANDARD_VECTORS.sm3.abc.expectedHex });
  const candidatesIn = el("textarea", { class: "gm-textarea mono", value: "123456\nabc\npassword\nadmin" });

  const padCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("tune"), el("span", { text: tr.pair("标准数据填充 (dataPadding)", "Data Padding") }))),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("填充方案", "Scheme"), control: schemeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("分组字节数", "Block Size"), control: blockSizeIn, cleanMode: false, tr }),
      makeField({ label: tr.pair("输入编码", "Input Enc"), control: padInEncSel, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("输入数据", "Input"), control: padDataIn, counterEnc: () => padInEncSel.value, wide: true, tr }),
    el(
      "div",
      { class: "gm-bar-row" },
      el("button", {
        type: "button", class: "gm-btn primary",
        onclick: async () => {
          try {
            const res = await runLiveOp("dataPadding", (op) =>
              op.encode(padDataIn.value, { scheme: schemeSel.value, blockSize: Number(blockSizeIn.value || 16), inEnc: padInEncSel.value, outEnc: "hex" })
            );
            out.setResult(res, { badgeText: "Pad" });
          } catch (e) { out.setError(e); }
        },
      }, msym("lock"), el("span", { text: tr.pair("填充", "Pad") })),
      el("button", {
        type: "button", class: "gm-btn",
        onclick: async () => {
          try {
            const res = await runLiveOp("dataPadding", (op) =>
              op.decode(cleanText(padDataIn.value), { scheme: schemeSel.value, blockSize: Number(blockSizeIn.value || 16), inEnc: "hex", outEnc: "hex" })
            );
            out.setResult(res, { badgeText: "Unpad" });
          } catch (e) { out.setError(e); }
        },
      }, msym("key"), el("span", { text: tr.pair("去填充", "Unpad") }))
    )
  );

  const hashCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("search"), el("span", { text: tr.pair("哈希算法识别与明文匹配 (hashGuess)", "Hash Guess") }))),
    makeField({ label: tr.pair("目标摘要 (Hex / Base64)", "Target Hash"), control: targetHashIn, counterEnc: "hex", wide: true, tr }),
    makeField({ label: tr.pair("候选明文列表（每行一个）", "Candidate Plaintexts"), control: candidatesIn, counterEnc: "utf8", cleanMode: false, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", {
        type: "button", class: "gm-btn primary",
        onclick: async () => {
          try {
            await ensureSmModuleReady();
            const target = cleanText(targetHashIn.value);
            const rawText = String(candidatesIn.value || "");
            const lines = rawText.split(/\r?\n/).map((line) => line.replace(/\r$/, "")).filter((line) => line.length > 0);
            if (lines.length <= 1) {
              const single = lines.length === 1 ? lines[0] : rawText;
              const res = await runLiveOp("hashGuess", (op) =>
                op.run(single, { targetHash: target, msgEnc: "utf8", targetEnc: "auto", outputFormat: "report" })
              );
              out.setResult(res, { badgeText: "Hash Guess" });
              return;
            }
            const res = await runLiveOp("hashGuess", async (op) => {
              const hits = [];
              const summaries = [];
              for (let i = 0; i < lines.length; i++) {
                const cand = lines[i];
                const jsonRaw = await op.run(cand, { targetHash: target, msgEnc: "utf8", targetEnc: "auto", outputFormat: "json" });
                let parsed = null;
                try { parsed = JSON.parse(typeof jsonRaw === "string" ? jsonRaw : String(jsonRaw?.text || "")); } catch { parsed = null; }
                const matched = Array.isArray(parsed?.matches) ? parsed.matches : [];
                if (matched.length) {
                  for (const m of matched) {
                    hits.push({ line: i + 1, candidate: cand, algo: m.name || m.id || m.algorithm || "MATCH", digest: m.hex || m.digest || "" });
                  }
                }
                summaries.push(`#${i + 1} ${JSON.stringify(cand)} -> ${matched.length ? matched.map((m) => `[MATCH] ${m.name || m.id}`).join(", ") : "no match"}`);
              }
              if (hits.length) {
                const detail = await op.run(hits[0].candidate, { targetHash: target, msgEnc: "utf8", targetEnc: "auto", outputFormat: "report" });
                return [
                  `=== Multi-Line Hash Guess (${lines.length} candidates, ${hits.length} MATCH) ===`,
                  ...hits.map((h) => `[MATCH] Line #${h.line} ${JSON.stringify(h.candidate)} -> ${h.algo} (${h.digest})`),
                  "",
                  "--- Candidate Scan Summary ---",
                  ...summaries,
                  "",
                  typeof detail === "string" ? detail : String(detail?.text || ""),
                ].join("\n");
              }
              return [
                `=== Multi-Line Hash Guess (${lines.length} candidates, 0 MATCH) ===`,
                "[NO MATCH] None of the candidate lines matched the target digest.",
                "",
                ...summaries,
              ].join("\n");
            });
            out.setResult(res, { badgeText: "Hash Guess" });
          } catch (e) { out.setError(e); }
        },
      }, msym("bolt"), el("span", { text: tr.pair("开始识别匹配", "Match Hash") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, el("div", { class: "gm-stage" }, padCard, hashCard), out.card));
  return () => out.clearBlobs();
}

// ============================================================
// Section 3: 证书、签章与 CMS 合规中心 (STRICTLY ZERO Sniffer/PCAP)
// ============================================================

function buildCertSection({ tr, registerCleanup }) {
  const wrap = el("div", { class: "gm-stage" });
  const stage = el("div", { class: "gm-stage" });
  let subCleanup = () => {};

  function renderSub(id) {
    subCleanup();
    stage.replaceChildren();
    if (id === "seal") subCleanup = buildSealPanel(stage, tr);
    else if (id === "revoke") subCleanup = buildCertRevokePanel(stage, tr);
    else if (id === "issue") subCleanup = buildCertIssuePanel(stage, tr);
    else if (id === "cms") subCleanup = buildCmsRfc3161Panel(stage, tr);
    else subCleanup = buildAsn1CertPanel(stage, tr);
    enterSurface(stage, 6);
  }

  const subtabs = makeSubtabs(
    [
      { id: "seal", label: tr.pair("签章验签", "Seals"), icon: "verified_user" },
      { id: "revoke", label: tr.pair("吊销 / OCSP", "OCSP / CRL"), icon: "check_circle" },
      { id: "issue", label: tr.pair("签发换钥", "Issue / Replace"), icon: "edit" },
      { id: "cms", label: tr.pair("CMS / 时间戳", "CMS / TSA"), icon: "description" },
      { id: "asn1", label: tr.pair("ASN.1 解析", "ASN.1 Tree"), icon: "account_tree" },
    ],
    "seal",
    renderSub,
    "gm-sub-cert"
  );

  wrap.append(subtabs, stage);
  renderSub("seal");
  registerCleanup(() => subCleanup());
  return wrap;
}

function buildSealPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("电子签章验签报告", "Electronic Seal Verification"));
  let uploadedBytes = null;
  let uploadedName = "";
  const fileInfoEl = el("span", { class: "gm-counter-pill", text: tr.pair("未上传文件", "No file loaded") });
  const fileIn = el("input", { type: "file", hidden: true, accept: ".ofd,.pdf,.dat,.der,.pem,.bin" });
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files?.[0];
    fileIn.value = "";
    if (!f) return;
    uploadedBytes = new Uint8Array(await f.arrayBuffer());
    uploadedName = f.name;
    fileInfoEl.textContent = `${f.name} (${fmtByteSize(uploadedBytes.length)})`;
  });

  const pasteIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("也可直接粘贴 SignedValue.dat / SESeal Base64 或 Hex…", "Or paste SES_Signature / SESeal Base64 or Hex…") });
  const anchorIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("可选信任锚 CA PEM", "Optional Trust Anchor PEM") });
  const atIn = el("input", { class: "gm-input mono", type: "text", placeholder: "2026-12-05T08:00:00Z" });
  const sm2IdIn = el("input", { class: "gm-input mono", type: "text", value: "auto" });

  async function runSeal() {
    try {
      const params = {
        anchor: anchorIn.value,
        at: atIn.value,
        sm2Id: sm2IdIn.value || "auto",
        extractImages: true,
      };
      if (uploadedBytes && uploadedBytes.length) params.rawBytes = uploadedBytes;
      const res = await runLiveOp("ofdSealVerify", (op) => op.run(pasteIn.value, params));
      const txt = typeof res === "string" ? res : res?.text || "";
      const valid = /VALID|通过|PASS/i.test(txt) && !/INVALID|FAIL|ERROR/i.test(txt);
      out.setResult(res, { state: valid ? "ok" : "error", badgeText: uploadedName || (valid ? "Seal Valid" : "Verified") });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("verified_user"), el("span", { text: "OFD / PDF" }))),
    el(
      "div",
      { class: "gm-file-drop" },
      el("div", { class: "gm-bar-row" },
        el("button", { type: "button", class: "gm-btn sm tonal", onclick: () => fileIn.click() }, msym("cloud_upload"), el("span", { text: tr.pair("选择 .ofd / .pdf / .dat 文件", "Choose .ofd / .pdf / .dat") })),
        fileIn,
        fileInfoEl
      )
    ),
    makeField({ label: tr.pair("或者粘贴 Base64 / Hex 签章结构", "Or Paste Base64 / Hex Seal"), control: pasteIn, counterEnc: "utf8", wide: true, tr }),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("校验时刻 (可选)", "Check Time"), control: atIn, tr }),
      makeField({ label: "SM2 ID (auto)", control: sm2IdIn, tr })
    ),
    makeField({ label: tr.pair("信任锚根证书 PEM (可选)", "Trust Anchor PEM (Optional)"), control: anchorIn, cleanMode: "pem", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", onclick: runSeal }, msym("bolt"), el("span", { text: tr.pair("执行离线验章", "Verify Seal") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildCertRevokePanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("证书合规 / 撤销核验报告", "Compliance & Revocation Output"));
  const leafIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN CERTIFICATE----- …" });
  const issuerIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN CERTIFICATE----- (Issuer CA, optional for compliance)" });
  const crlIn = el("textarea", { class: "gm-textarea mono", placeholder: "-----BEGIN X509 CRL----- (optional offline CRL)" });
  const ocspIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("ASN.1 DER/PEM/Hex/Base64 OCSP 请求或响应报文", "ASN.1 DER/PEM/Hex/Base64 OCSPRequest / OCSPResponse") });
  const ocspUrlIn = el("input", { class: "gm-input mono", type: "text", placeholder: "http://ocsp.example.test/ocsp" });
  const profileSel = el("select", { class: "gm-select" },
    el("option", { value: "auto" }, "auto (RFC 5280 / GM/T 0015)"),
    el("option", { value: "gmt0015" }, "GM/T 0015-2021 国密数字证书"),
    el("option", { value: "rfc5280_server" }, "RFC 5280 TLS Server Leaf"),
    el("option", { value: "rfc5280_ca" }, "RFC 5280 CA Certificate")
  );
  const hashAlgSel = el("select", { class: "gm-select" },
    el("option", { value: "sha256" }, "SHA-256"),
    el("option", { value: "sm3" }, "SM3 (GM/T 0015)"),
    el("option", { value: "sha1" }, "SHA-1"),
    el("option", { value: "sha384" }, "SHA-384")
  );

  let leafBytes = null;
  const leafFileIn = el("input", { type: "file", hidden: true, accept: ".cer,.crt,.pem,.der" });
  leafFileIn.addEventListener("change", async () => {
    const f = leafFileIn.files?.[0];
    leafFileIn.value = "";
    if (!f) return;
    const u8 = new Uint8Array(await f.arrayBuffer());
    const textHead = TD_UTF8.decode(u8.slice(0, 40));
    if (/-----BEGIN/i.test(textHead)) {
      leafBytes = null;
      setFieldValue(leafIn, TD_UTF8.decode(u8));
    } else {
      leafBytes = u8;
      setFieldValue(leafIn, bytesToHex(u8));
    }
    showToast(`${tr.pair("已导入证书", "Loaded cert")}: ${f.name}`);
  });

  // Strict OCSP ASN.1 DER/PEM/Hex/Base64 upload (no PCAP/sniffer formats).
  const ocspFileIn = el("input", { type: "file", hidden: true, accept: ".der,.pem,.req,.ors,.txt" });
  ocspFileIn.addEventListener("change", async () => {
    const f = ocspFileIn.files?.[0];
    ocspFileIn.value = "";
    if (!f) return;
    const u8 = new Uint8Array(await f.arrayBuffer());
    const head = TD_UTF8.decode(u8.slice(0, 40));
    setFieldValue(ocspIn, /-----BEGIN/i.test(head) ? TD_UTF8.decode(u8) : bytesToHex(u8));
  });

  async function runCompliance() {
    try {
      const res = await runLiveOp("certComplianceCheck", (op) =>
        op.run(leafIn.value, {
          rawBytes: leafBytes || undefined,
          profile: profileSel.value,
          issuerChain: issuerIn.value,
          requireRevocationInfo: false,
          outputFormat: "report",
        })
      );
      out.setResult(res, { badgeText: "Compliance Check" });
    } catch (e) {
      out.setError(e);
    }
  }

  async function runOcspParse() {
    try {
      const compactHex = cleanText(ocspIn.value).replace(/^0x/i, "").toLowerCase();
      if (/^(d4c3b2a1|a1b2c3d4|4d3cb2a1|a1b23c4d|0a0d0d0a)/.test(compactHex)) {
        throw new Error(tr.pair(
          "仅支持 ASN.1 DER / PEM / Hex / Base64 报文",
          "Accepts ASN.1 DER / PEM / Hex / Base64 messages only"
        ));
      }
      const res = await runLiveOp("ocspParse", (op) => op.run(ocspIn.value, {}));
      out.setResult(res, { badgeText: "ASN.1 OCSP Parse" });
    } catch (e) {
      out.setError(e);
    }
  }

  async function fillDemoCertChain() {
    try {
      const caRes = await runLiveOp("certIssue", (op) =>
        op.run("", {
          mode: "sign_cert",
          alg: "sm2",
          subject: "/CN=Demo SM2 Root CA/O=GM Compliance/C=CN",
          isCa: true,
          days: 3650,
        })
      );
      const caCertFile = caRes.files?.find((f) => /\.crt$/i.test(f.name) || /cert/i.test(f.name));
      const caKeyFile = caRes.files?.find((f) => /\.key$/i.test(f.name) || /key/i.test(f.name));
      if (!caCertFile || !caKeyFile) throw new Error("Failed to issue demo CA");
      const caCertPem = TD_UTF8.decode(caCertFile.bytes);
      const caKeyPem = TD_UTF8.decode(caKeyFile.bytes);
      const leafRes = await runLiveOp("certIssue", (op) =>
        op.run("", {
          mode: "sign_cert",
          alg: "sm2",
          subject: "/CN=leaf.gmhub.local/O=GM Compliance/C=CN",
          isCa: false,
          days: 365,
          aiaOcspUrl: "http://ocsp.example.test/ocsp",
          caCertPem,
          caKeyPem,
        })
      );
      const leafCertFile = leafRes.files?.find((f) => /\.crt$/i.test(f.name) || /cert/i.test(f.name));
      if (!leafCertFile) throw new Error("Failed to issue demo leaf");
      leafBytes = null;
      setFieldValue(leafIn, TD_UTF8.decode(leafCertFile.bytes));
      setFieldValue(issuerIn, caCertPem);
      setFieldValue(ocspUrlIn, "http://ocsp.example.test/ocsp");
      showToast(tr.pair("已本地签发 SM2 CA + 叶子证书并填入（含 OCSP AIA）", "Issued local SM2 CA + leaf cert pair"));
    } catch (e) {
      out.setError(e);
    }
  }

  async function runRevocation(online, triggerEl) {
    try {
      await ensureOp("certRevocationCheck");
      await ensureSmModuleReady();
      const res = await checkCertRevocation({
        leafCert: leafBytes || leafIn.value,
        issuerCert: issuerIn.value,
        crl: crlIn.value,
        ocspResponse: ocspIn.value,
        ocspUrl: ocspUrlIn.value,
        hashAlg: hashAlgSel.value,
        sm2Id: "auto",
        online: Boolean(online),
        confirmNetwork: online
          ? (reqInfo) => requestNetworkConsent({ ...reqInfo, triggerEl })
          : undefined,
      });
      out.setResult(formatRevocationReport(res), {
        state: res.verdict === "PASS" || res.verdict === "GOOD" ? "ok" : "error",
        badgeText: online ? "Online OCSP" : "Offline Revocation",
      });
    } catch (e) {
      if (e && e.code === "EBCTF_NETWORK_CONSENT_DENIED") {
        out.setResult(`${tr.t("onlineCancelled")}\n[${e.code}] ${e.message}`, {
          state: "error",
          badgeText: tr.pair("已保持离线", "Offline Kept"),
        });
        showToast(tr.t("onlineCancelled"));
        return;
      }
      out.setError(e);
    }
  }

  const onlineBtn = el("button", {
    type: "button",
    class: "gm-btn tonal",
    "data-gm-action": "ocsp-online",
    onclick: () => runRevocation(true, onlineBtn),
  }, msym("public"), el("span", { text: tr.t("onlineOcspCheck") }));

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("check_circle"), el("span", { text: tr.pair("X.509 合规与吊销状态检查", "X.509 Compliance & Revocation") })),
      el("div", { class: "gm-bar-row" },
        el("button", { type: "button", class: "gm-btn sm", "data-gm-action": "cert-demo-pair", onclick: fillDemoCertChain }, msym("bolt"), el("span", { text: tr.pair("生成示例 SM2 证书对", "Demo SM2 Cert Pair") })),
        el("button", { type: "button", class: "gm-btn sm", onclick: () => leafFileIn.click() }, msym("upload"), el("span", { text: tr.pair("导入叶子证书", "Load Leaf Cert") }))
      ),
      leafFileIn
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("合规模板", "Profile"), control: profileSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("CertID 摘要", "CertID Hash"), control: hashAlgSel, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("叶子证书 (PEM / DER Hex)", "Leaf Certificate"), control: leafIn, cleanMode: "pem", counterEnc: "utf8", wide: true, tr }),
    makeField({ label: tr.pair("签发 CA 证书 (PEM)", "Issuer CA Certificate"), control: issuerIn, cleanMode: "pem", counterEnc: "utf8", wide: true, tr }),
    makeField({ label: tr.pair("离线 CRL (可选 PEM / Hex)", "Offline CRL (Optional)"), control: crlIn, cleanMode: "pem", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn", "data-gm-action": "cert-compliance", onclick: runCompliance }, msym("verified_user"), el("span", { text: tr.pair("证书规范合规检查", "Check Compliance") })),
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "ocsp-offline", onclick: () => runRevocation(false) }, msym("lock"), el("span", { text: tr.t("offlineCheck") })),
      onlineBtn
    ),
    el(
      "div",
      { class: "gm-card-head" },
      el("h4", { class: "gm-card-title" }, msym("description"), el("span", { text: tr.pair("OCSP ASN.1 报文解析 (DER/PEM/Hex/Base64)", "OCSP ASN.1 Parser") })),
      el("button", { type: "button", class: "gm-btn sm", onclick: () => ocspFileIn.click() }, msym("upload"), el("span", { text: tr.pair("导入 .der/.pem/.ors", "Load ASN.1 OCSP") })),
      ocspFileIn
    ),
    makeField({ label: tr.pair("OCSP 请求/响应数据", "OCSP Payload"), control: ocspIn, counterEnc: "utf8", wide: true, tr }),
    makeField({ label: tr.pair("在线 OCSP URL (可选，默认取证书 AIA)", "Online OCSP URL"), control: ocspUrlIn, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn", "data-gm-action": "ocsp-parse", onclick: runOcspParse }, msym("query_stats"), el("span", { text: tr.pair("解析 OCSP ASN.1 报文", "Parse OCSP ASN.1") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildCertIssuePanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("证书签发与替换产物", "Issued / Replaced Certificate"));
  const modeSel = el("select", { class: "gm-select" },
    el("option", { value: "sign_cert" }, tr.pair("签发 X.509 v3 证书 (自签 CA / CA 签发)", "Issue X.509 v3 Cert")),
    el("option", { value: "csr" }, tr.pair("生成 PKCS#10 CSR 请求", "Generate PKCS#10 CSR")),
    el("option", { value: "replace_pubkey" }, tr.pair("替换证书公钥并重签 (certReplace)", "Replace PubKey & Re-sign"))
  );
  const algSel = el("select", { class: "gm-select" },
    el("option", { value: "sm2" }, "SM2 (sm2p256v1 + SM3)"),
    el("option", { value: "p256" }, "ECDSA P-256"),
    el("option", { value: "p384" }, "ECDSA P-384"),
    el("option", { value: "rsa2048" }, "RSA-2048"),
    el("option", { value: "ed25519" }, "Ed25519")
  );
  const subjectIn = el("input", { class: "gm-input", type: "text", value: "/CN=gmhub.local/O=GM Compliance/C=CN" });
  const daysIn = makeNumberControl({ value: "365", min: 1, max: 36500, step: 1 });
  const sanIn = el("input", { class: "gm-input", type: "text", placeholder: "DNS:gmhub.local, IP:127.0.0.1" });
  const isCaChk = el("input", { type: "checkbox" });
  const origCertIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("仅用于 certReplace：原证书 PEM", "For certReplace: original cert PEM") });
  const caCertIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("可选 CA 证书 PEM（留空自签/自生成 CA）", "Optional CA cert PEM") });
  const caKeyIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("可选 CA 私钥 PEM", "Optional CA private key PEM") });

  async function runIssue() {
    try {
      let res;
      if (modeSel.value === "replace_pubkey") {
        res = await runLiveOp("certReplace", (op) =>
          op.run(origCertIn.value, {
            mode: "replace_pubkey",
            skiAkiMode: "auto",
            alg: algSel.value,
            caCertPem: caCertIn.value,
            caKeyPem: caKeyIn.value,
          })
        );
      } else {
        res = await runLiveOp("certIssue", (op) =>
          op.run("", {
            mode: modeSel.value,
            alg: algSel.value,
            subject: subjectIn.value,
            isCa: isCaChk.checked,
            days: Number(daysIn.value || 365),
            san: sanIn.value,
            caCertPem: caCertIn.value,
            caKeyPem: caKeyIn.value,
          })
        );
      }
      out.setResult(res, { badgeText: `${algSel.value.toUpperCase()} ${modeSel.value}` });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("edit"), el("span", { text: tr.pair("离线 PKI 签发与公钥替换", "Offline Cert Issue & Key Replace") }))),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("模式", "Mode"), control: modeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("算法套件", "Algorithm"), control: algSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("主题 DN", "Subject"), control: subjectIn, tr }),
      makeField({ label: tr.pair("有效期 (天)", "Days"), control: daysIn, cleanMode: false, tr }),
      makeField({ label: "SAN (SubjectAltName)", control: sanIn, tr }),
      el("div", { class: "gm-field" },
        el("span", { class: "gm-field-label", text: tr.pair("基本约束", "Constraints") }),
        el("label", { class: "gm-switch-row" }, isCaChk, el("span", { text: tr.pair("设为 CA 证书 (BasicConstraints CA=TRUE)", "Mark as CA") }))
      )
    ),
    makeField({ label: tr.pair("原证书 PEM (仅替换公钥时填写)", "Original Cert (for Replace)"), control: origCertIn, cleanMode: "pem", wide: true, tr }),
    makeField({ label: tr.pair("签发者 CA 证书 PEM (可选)", "Issuer CA Cert PEM (Optional)"), control: caCertIn, cleanMode: "pem", wide: true, tr }),
    makeField({ label: tr.pair("签发者 CA 私钥 PEM (可选)", "Issuer CA Key PEM (Optional)"), control: caKeyIn, cleanMode: "pem", wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", onclick: runIssue }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildCmsRfc3161Panel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("CMS / 时间戳输出", "CMS / RFC 3161 Output"));
  const modeSel = el("select", { class: "gm-select" },
    el("option", { value: "parse" }, "CMS/PKCS#7 解析 (cmsSignEnvelope parse)"),
    el("option", { value: "sign" }, "CMS SignedData 签名"),
    el("option", { value: "envelope" }, "CMS EnvelopedData 数字信封"),
    el("option", { value: "sign_and_envelope" }, "GM/T 0010 签名并加密"),
    el("option", { value: "verify" }, "CMS 签名验签 (cmsVerify)"),
    el("option", { value: "tsa" }, "RFC 3161 时间戳令牌解析与验签")
  );
  const cipherSel = el("select", { class: "gm-select" },
    el("option", { value: "sm4-cbc" }, "SM4-CBC (GM/T 0010)"),
    el("option", { value: "aes-256-cbc" }, "AES-256-CBC"),
    el("option", { value: "aes-128-cbc" }, "AES-128-CBC")
  );
  const nestedSel = el("select", { class: "gm-select" },
    el("option", { value: "gmt0010_signed_enveloped" }, "GM/T 0010 SignedAndEnvelopedData"),
    el("option", { value: "cms_nested" }, "RFC 5652 EnvelopedData(SignedData)")
  );
  const payloadIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("待签/待封明文 或 待解析/验签的 PEM/DER CMS / TimeStampToken…", "Plaintext or CMS / TimeStampToken PEM/Base64/Hex…") });
  const certIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("签名者/接收者/TSA 证书 PEM (可选)", "Signer / Recipient / TSA Cert PEM") });
  const keyIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("签名私钥 / 解封私钥 PEM (留空可自动生成测试密钥)", "Private Key PEM") });
  const extraDataIn = el("textarea", { class: "gm-textarea mono", placeholder: tr.pair("分离签名的原文或 TSA 比对原数据 (可选)", "Detached content / TSA original data") });

  async function runCms() {
    const m = modeSel.value;
    try {
      let res;
      if (m === "tsa") {
        res = await runLiveOp("timestampTokenParse", (op) =>
          op.run(payloadIn.value, { data: extraDataIn.value, dataEnc: "utf8", verifySig: true, tsaCert: certIn.value, requireSignedAttrs: true, outputFormat: "report" })
        );
      } else if (m === "verify") {
        res = await runLiveOp("cmsVerify", (op) =>
          op.run(payloadIn.value, { content: extraDataIn.value, certs: certIn.value, requireSignedAttrs: true })
        );
      } else {
        res = await runLiveOp("cmsSignEnvelope", (op) =>
          op.run(payloadIn.value, {
            mode: m,
            dataEnc: "utf8",
            cipher: cipherSel.value,
            nestedStyle: nestedSel.value,
            signerCertPem: certIn.value,
            signerKeyPem: keyIn.value,
            recipCertPem: certIn.value,
            privKeyPem: keyIn.value,
            outFormat: "pem",
          })
        );
      }
      out.setResult(res, { badgeText: m.toUpperCase() });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el("div", { class: "gm-card-head" }, el("h3", { class: "gm-card-title" }, msym("description"), el("span", { text: "PKCS#7 / CMS (GM/T 0010) & RFC 3161" }))),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("操作", "Action"), control: modeSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("信封对称算法", "Cipher"), control: cipherSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("组合封包风格", "Nested Style"), control: nestedSel, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("主输入 (明文 / CMS / TimeStampToken)", "Primary Input"), control: payloadIn, counterEnc: "utf8", cleanMode: "pem", wide: true, tr }),
    makeField({ label: tr.pair("证书 PEM (可选)", "Certificate PEM"), control: certIn, cleanMode: "pem", wide: true, tr }),
    makeField({ label: tr.pair("私钥 PEM (可选)", "Private Key PEM"), control: keyIn, cleanMode: "pem", wide: true, tr }),
    makeField({ label: tr.pair("分离原文 / TSA 原数据 (可选)", "Detached Content / TSA Data"), control: extraDataIn, wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", onclick: runCms }, msym("bolt"), el("span", { text: tr.t("run") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildAsn1CertPanel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("ASN.1 / DER TLV 树状解析", "ASN.1 / DER TLV Tree"));
  let uploadedBytes = null;
  let uploadedName = "";
  const fileInfoEl = el("span", { class: "gm-counter-pill", text: tr.pair("未上传二进制文件", "No binary file") });
  const fileIn = el("input", {
    type: "file",
    hidden: true,
    accept: ".der,.cer,.crt,.pem,.p7b,.crl,.csr,.key,.bin,.txt",
  });
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files?.[0];
    fileIn.value = "";
    if (!f) return;
    uploadedBytes = new Uint8Array(await f.arrayBuffer());
    uploadedName = f.name;
    fileInfoEl.textContent = `${f.name} (${fmtByteSize(uploadedBytes.length)})`;
    showToast(`${tr.pair("已载入 ASN.1 文件", "Loaded ASN.1 file")}: ${f.name}`);
  });

  const payloadIn = el("textarea", {
    class: "gm-textarea mono",
    "data-gm-asn1-input": "1",
    placeholder: tr.pair("粘贴 PEM / DER Hex / Base64（或点击上方载入标准样本 / 上传二进制证书）…", "Paste PEM / DER Hex / Base64, or load a sample / binary file above…"),
  });
  const fmtSel = el("select", { class: "gm-select" },
    el("option", { value: "tree" }, tr.pair("缩进树状视图 (tree)", "Structured TLV Tree (tree)")),
    el("option", { value: "summary" }, tr.pair("高层合规摘要 (summary)", "Summary & OID Inventory (summary)")),
    el("option", { value: "json" }, tr.pair("机读 JSON AST (json)", "JSON AST (json)"))
  );
  const strictChk = el("input", { type: "checkbox" });
  const nestedChk = el("input", { type: "checkbox", checked: true });

  async function runAsn1() {
    try {
      const params = {
        inputFormat: uploadedBytes && !payloadIn.value.trim() ? "raw" : "auto",
        outputFormat: fmtSel.value,
        strictDer: strictChk.checked,
        expandNested: nestedChk.checked,
      };
      if (uploadedBytes && uploadedBytes.length && !payloadIn.value.trim()) {
        params.rawBytes = uploadedBytes;
      }
      const res = await runLiveOp("asn1Parse", (op) => op.run(payloadIn.value, params));
      out.setResult(res, {
        state: "ok",
        badgeText: uploadedName && !payloadIn.value.trim() ? uploadedName : `ASN.1 (${fmtSel.value})`,
      });
    } catch (e) {
      out.setError(e);
    }
  }

  function loadSample(text, label) {
    uploadedBytes = null;
    uploadedName = "";
    fileInfoEl.textContent = tr.pair("已载入内置标准 DER 样本", "Built-in DER sample loaded");
    setFieldValue(payloadIn, text);
    showToast(label);
    runAsn1();
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("account_tree"), el("span", { text: tr.pair("通用 ASN.1 / DER TLV 解析器 (ITU-T X.690)", "General ASN.1 / DER TLV Parser (ITU-T X.690)") }))
    ),
    el(
      "div",
      { class: "gm-vec-bar" },
      el("span", { class: "gm-vec-label", text: tr.pair("标准 DER 示例：", "Samples:") }),
      el("button", {
        type: "button",
        class: "gm-btn sm",
        "data-gm-action": "asn1-sample-spki",
        onclick: () => loadSample(ASN1_SAMPLE_DER.sm2SpkiPem, tr.pair("已载入 SM2 SPKI 公钥 PEM 示例", "Loaded SM2 SPKI PEM sample")),
      }, tr.pair("SM2 SPKI 公钥", "SM2 SPKI PEM")),
      el("button", {
        type: "button",
        class: "gm-btn sm",
        "data-gm-action": "asn1-sample-sig",
        onclick: () => loadSample(ASN1_SAMPLE_DER.sm2SigHex, tr.pair("已载入 SM2 DER 签名示例", "Loaded SM2 DER signature sample")),
      }, tr.pair("SM2 DER 签名", "SM2 DER Sig")),
      el("button", {
        type: "button",
        class: "gm-btn sm",
        "data-gm-action": "asn1-sample-nested",
        onclick: () => loadSample(ASN1_SAMPLE_DER.nestedExtHex, tr.pair("已载入嵌套 X.509 扩展 DER 示例", "Loaded nested X.509 extension sample")),
      }, tr.pair("嵌套 X.509 扩展", "Nested Ext DER"))
    ),
    el(
      "div",
      { class: "gm-file-drop" },
      el(
        "div",
        { class: "gm-bar-row" },
        el("button", { type: "button", class: "gm-btn sm tonal", onclick: () => fileIn.click() }, msym("cloud_upload"), el("span", { text: tr.pair("选择 .der/.cer/.pem/.p7b/.crl/.csr", "Load DER / PEM File") })),
        fileIn,
        fileInfoEl
      ),
      el("button", {
        type: "button",
        class: "gm-btn sm",
        onclick: () => {
          uploadedBytes = null;
          uploadedName = "";
          fileInfoEl.textContent = tr.pair("未上传二进制文件", "No binary file");
          setFieldValue(payloadIn, "");
        },
      }, tr.pair("清空", "Clear"))
    ),
    makeField({ label: tr.pair("PEM / DER Hex / Base64 输入", "PEM / DER Hex / Base64 Input"), control: payloadIn, counterEnc: "utf8", cleanMode: "pem", wide: true, tr }),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("输出格式", "Output Format"), control: fmtSel, cleanMode: false, tr }),
      el(
        "div",
        { class: "gm-field" },
        el("span", { class: "gm-field-label", text: tr.pair("解析选项", "Options") }),
        el("label", { class: "gm-switch-row" }, nestedChk, el("span", { text: tr.pair("递归展开内嵌 DER (OCTET/BIT STRING)", "Expand nested DER") })),
        el("label", { class: "gm-switch-row" }, strictChk, el("span", { text: tr.pair("严格 DER 校验模式 (违规即报错)", "Strict DER mode") }))
      )
    ),
    el(
      "div",
      { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "asn1-run", onclick: runAsn1 }, msym("bolt"), el("span", { text: tr.pair("解析 ASN.1 结构", "Parse ASN.1") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

// ============================================================
// Section 4: 随机检测 (GM/T 0005 大文件分片采样) & 模块自检 (GM/T 0028)
// ============================================================

function buildRandomSection({ tr, onStatusChanged, registerCleanup }) {
  const wrap = el("div", { class: "gm-stage" });
  const stage = el("div", { class: "gm-stage" });
  let subCleanup = () => {};

  function renderSub(id) {
    subCleanup();
    stage.replaceChildren();
    if (id === "gmt0005") subCleanup = buildGmt0005Panel(stage, tr);
    else subCleanup = buildSelfTestPanel(stage, tr, onStatusChanged);
    enterSurface(stage, 6);
  }

  const subtabs = makeSubtabs(
    [
      { id: "gmt0005", label: "GM/T 0005", icon: "analytics" },
      { id: "selftest", label: tr.pair("GM/T 0028 自检", "GM/T 0028 Test"), icon: "verified_user" },
    ],
    "gmt0005",
    renderSub,
    "gm-sub-random"
  );

  wrap.append(subtabs, stage);
  renderSub("gmt0005");
  registerCleanup(() => subCleanup());
  return wrap;
}

function buildGmt0005Panel(host, tr) {
  const out = makeOutputPane(tr, tr.pair("GM/T 0005 检验报告", "GM/T 0005 Report"));
  let selectedFile = null;
  const fileMetaBadge = el("span", { class: "gm-counter-pill", text: tr.pair("未选择文件", "No file") });

  const fileIn = el("input", { type: "file", hidden: true });
  fileIn.addEventListener("change", () => {
    selectedFile = fileIn.files?.[0] || null;
    fileIn.value = "";
    fileMetaBadge.textContent = selectedFile
      ? `${selectedFile.name} · ${fmtByteSize(selectedFile.size)}`
      : tr.pair("未选择文件", "No file");
  });

  const windowPresetSel = el("select", { class: "gm-select" },
    el("option", { value: "a1" }, tr.pair("A1 档切片 (2,500 B / 20,000 bit)", "A1 Window (2,500 B / 20k bit)")),
    el("option", { value: "a2" }, tr.pair("A2 档切片 (125,000 B / 1,000,000 bit)", "A2 Window (125 KB / 1M bit)")),
    el("option", { value: "custom" }, tr.pair("自定义字节偏移 + 采样长度", "Custom Offset & Length")),
    el("option", { value: "full" }, tr.pair("完整读取 (仅限 ≤ 2 MB 小文件)", "Full Read (<= 2 MB)"))
  );
  const offsetIn = makeNumberControl({ value: "0", min: 0, step: 1 });
  const sampleBytesIn = makeNumberControl({ value: "2500", min: 1, max: 2 * 1024 * 1024, step: 1 });
  windowPresetSel.addEventListener("change", () => {
    if (windowPresetSel.value === "a1") sampleBytesIn.value = "2500";
    else if (windowPresetSel.value === "a2") sampleBytesIn.value = "125000";
  });

  const inputFmtSel = el("select", { class: "gm-select" },
    el("option", { value: "auto" }, "auto (01 比特 / Hex)"),
    el("option", { value: "binary" }, "binary (0/1)"),
    el("option", { value: "hex" }, "hex"),
    el("option", { value: "sampleSet" }, "sampleSet (多行样本集 §6)")
  );
  const profileSel = el("select", { class: "gm-select" },
    el("option", { value: "auto" }, "auto"),
    el("option", { value: "A1" }, "A1 (n=20,000 bit)"),
    el("option", { value: "A2" }, "A2 (n=1,000,000 bit)"),
    el("option", { value: "A3" }, "A3 (n=100,000,000 bit)")
  );
  const methodSel = el("select", { class: "gm-select" },
    el("option", { value: "all" }, tr.pair("全部 15 项检测 (M01..M15)", "All 15 Tests")),
    ...Array.from({ length: 15 }, (_, i) => {
      const m = `M${String(i + 1).padStart(2, "0")}`;
      return el("option", { value: m }, m);
    })
  );
  const alphaIn = el("input", { class: "gm-input mono", type: "text", value: "0.01" });
  const seqIn = el("textarea", {
    class: "gm-textarea mono",
    placeholder: tr.pair("粘贴 01 二进制串或 Hex 序列（或上方选择大文件仅读取分片窗口）…", "Paste binary 01 / hex sequence, or load a file above for chunked window sampling…"),
  });

  function fillSampleBits() {
    // Generate deterministic 2,500 bytes (20,000 bits) from iterated SM3 blocks for offline demo testing
    inputFmtSel.value = "hex";
    profileSel.value = "A1";
    const seed = new Uint8Array(32);
    seed[0] = 0x47; seed[1] = 0x4d; seed[2] = 0x35;
    let state = seed;
    const hexParts = [];
    for (let i = 0; i < 79; i++) {
      state = sm3Bytes(state);
      hexParts.push(bytesToHex(state));
    }
    setFieldValue(seqIn, hexParts.join("").slice(0, 5000));
    showToast(tr.pair("已生成 20,000 bit 确定性 SM3 伪随机演示序列 (A1 档)", "Generated 20,000-bit SM3 test sample (A1)"));
  }

  async function run0005(sourceType) {
    try {
      await ensureOp("gmt0005");
      if (sourceType === "file") {
        if (!selectedFile) {
          showToast(tr.pair("请先选择一个待检测文件", "Select a file first"));
          return;
        }
        const offset = Math.max(0, Math.min(selectedFile.size, Math.floor(Number(offsetIn.value || 0))));
        let wantBytes = Math.floor(Number(sampleBytesIn.value || 2500));
        if (windowPresetSel.value === "full") {
          if (selectedFile.size > 2 * 1024 * 1024) {
            throw new Error(tr.pair("完整读取模式限制文件 ≤ 2 MB，大文件请改用 A1/A2/自定义分片窗口", "Full mode caps at 2 MB; use A1/A2/custom window for large files"));
          }
          wantBytes = selectedFile.size;
        }
        const end = Math.min(selectedFile.size, offset + Math.max(1, wantBytes));
        const sliceU8 = new Uint8Array(await selectedFile.slice(offset, end).arrayBuffer());
        const report = await getOp("gmt0005").run("", {
          rawBytes: sliceU8,
          inputFormat: "raw",
          profile: windowPresetSel.value === "a1" ? "A1" : windowPresetSel.value === "a2" ? "A2" : profileSel.value,
          method: methodSel.value,
          alpha: alphaIn.value || "0.01",
          outputFormat: "report",
        });
        const hdr = `[文件分片采样] 文件=${selectedFile.name} (原始 ${fmtByteSize(selectedFile.size)}), 窗口=[${offset}, ${end}) (${sliceU8.length} B = ${sliceU8.length * 8} bit)\n\n`;
        out.setResult(hdr + report, { badgeText: `${sliceU8.length * 8} bit File Slice` });
        return;
      }

      const res = await getOp("gmt0005").run(seqIn.value, {
        inputFormat: inputFmtSel.value,
        profile: profileSel.value,
        method: methodSel.value,
        alpha: alphaIn.value || "0.01",
        outputFormat: "report",
      });
      out.setResult(res, { badgeText: `GM/T 0005 (${profileSel.value})` });
    } catch (e) {
      out.setError(e);
    }
  }

  const formCard = el(
    "section",
    { class: "gm-card" },
    el(
      "div",
      { class: "gm-card-head" },
      el("h3", { class: "gm-card-title" }, msym("analytics"), el("span", { text: "GM/T 0005-2021 (15 项二元随机性检验)" })),
      el("button", { type: "button", class: "gm-btn sm", onclick: fillSampleBits }, msym("bolt"), el("span", { text: tr.pair("生成 20k bit 演示样本", "Fill 20k-bit Sample") }))
    ),
    el(
      "div",
      { class: "gm-file-drop" },
      el("div", { class: "gm-bar-row" },
        el("button", { type: "button", class: "gm-btn sm tonal", onclick: () => fileIn.click() }, msym("cloud_upload"), el("span", { text: tr.pair("选择大文件进行分片窗口采样", "Load File for Window Sampling") })),
        fileIn,
        fileMetaBadge
      ),
      el("button", { type: "button", class: "gm-btn sm primary", "data-gm-action": "gmt0005-file", onclick: () => run0005("file") }, tr.pair("检测文件采样窗口", "Test File Window"))
    ),
    el(
      "div",
      { class: "gm-form-grid" },
      makeField({ label: tr.pair("文件分片预设", "Window Preset"), control: windowPresetSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("起始偏移 (Bytes)", "Byte Offset"), control: offsetIn, cleanMode: false, tr }),
      makeField({ label: tr.pair("读取字节数", "Sample Bytes"), control: sampleBytesIn, cleanMode: false, tr }),
      makeField({ label: tr.pair("文本输入格式", "Text Format"), control: inputFmtSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("附录 A 档位", "Profile"), control: profileSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("检测项目", "Method"), control: methodSel, cleanMode: false, tr }),
      makeField({ label: tr.pair("显著性水平 α", "Alpha"), control: alphaIn, cleanMode: false, tr })
    ),
    makeField({ label: tr.pair("文本随机序列 (Hex / 01 串 / 样本集)", "Sequence Input"), control: seqIn, counterEnc: () => (inputFmtSel.value === "hex" ? "hex" : "bin"), wide: true, tr }),
    el("div", { class: "gm-bar-row" },
      el("button", { type: "button", class: "gm-btn primary", "data-gm-action": "gmt0005-text", onclick: () => run0005("text") }, msym("bolt"), el("span", { text: tr.pair("检测文本序列", "Test Sequence") }))
    )
  );

  host.append(el("div", { class: "gm-two-col" }, formCard, out.card));
  return () => out.clearBlobs();
}

function buildSelfTestPanel(host, tr, onStatusChanged) {
  const wrap = el("div", { class: "gm-stage" });
  const summaryCard = el("section", { class: "gm-card" });
  const katsGrid = el("div", { class: "gm-selftest-grid" });
  const filesWrap = el("div", { class: "gm-table-wrap" });

  function renderSnap(snap) {
    if (onStatusChanged) onStatusChanged(snap);
    summaryCard.replaceChildren();
    katsGrid.replaceChildren();
    filesWrap.replaceChildren();

    const ok = snap.state === "ready";
    const statusBadge = el("span", { class: `gm-badge ${ok ? "ok" : snap.state === "error" ? "err" : "warn"}` }, snap.state.toUpperCase());

    summaryCard.append(
      el(
        "div",
        { class: "gm-card-head" },
        el("h3", { class: "gm-card-title" }, msym("verified_user"), el("span", { text: tr.pair("GM/T 0028 模块自检", "GM/T 0028 Self-Test") })),
        el(
          "div",
          { class: "gm-bar-row" },
          statusBadge,
          el("button", { type: "button", class: "gm-btn sm", "data-gm-action": "selftest-status", onclick: () => execSelfTest("status") }, msym("info"), el("span", { text: tr.pair("刷新状态", "Status") })),
          el("button", { type: "button", class: "gm-btn sm primary", "data-gm-action": "selftest-retest", onclick: () => execSelfTest("retest") }, msym("refresh"), el("span", { text: tr.pair("重新自检", "Run Retest") }))
        )
      ),
      el("p", {
        class: "gm-card-desc",
        text: `${tr.pair("校验时间", "Verified At")}: ${snap.verifiedAt || "-"} · ${tr.pair("耗时", "Elapsed")}: ${snap.elapsedMs ?? "-"} ms · ${tr.pair("受保护算子", "Protected Ops")}: ${(snap.protectedOps || []).length}`,
      })
    );
    if (snap.errorMessage) {
      summaryCard.append(el("div", { class: "gm-cert-summary is-error" }, `${snap.errorCode}: ${snap.errorMessage}`));
    }

    for (const k of snap.katChecks || []) {
      katsGrid.append(
        el(
          "div",
          { class: "gm-kat-card" },
          el("div", { class: "gm-card-head" },
            el("strong", { text: k.id }),
            el("span", { class: `gm-badge ${k.pass ? "ok" : "err"}` }, k.pass ? "PASS" : "FAIL")
          ),
          el("span", { class: "gm-field-label", text: `${k.standard || ""} · ${k.elapsedMs} ms` }),
          k.reason ? el("span", { style: "color:var(--error)", text: k.reason }) : null
        )
      );
    }

    const tbody = el("tbody");
    for (const f of snap.integrityChecks || []) {
      tbody.append(
        el(
          "tr",
          {},
          el("td", { class: "mono", text: `src/core/${f.path}` }),
          el("td", { class: "mono", text: String(f.bytes ?? f.actualBytes ?? "-") }),
          el("td", { class: "mono", text: f.actualSha256 ? `${f.actualSha256.slice(0, 24)}…` : (f.reason || "-") }),
          el("td", {}, el("span", { class: `gm-badge ${f.pass ? "ok" : "err"}` }, f.pass ? "PASS" : "FAIL"))
        )
      );
    }
    if ((snap.integrityChecks || []).length) {
      filesWrap.append(
        el(
          "table",
          { class: "gm-table" },
          el("thead", {},
            el("tr", {},
              el("th", { text: tr.pair("受保护模块路径", "Protected Core File") }),
              el("th", { text: tr.pair("字节", "Bytes") }),
              el("th", { text: "SHA-256" }),
              el("th", { text: tr.pair("完整性", "Integrity") })
            )
          ),
          tbody
        )
      );
    }
  }

  async function execSelfTest(action) {
    try {
      await ensureOp("smModuleSelfTest");
      const raw = await getOp("smModuleSelfTest").run("", { action, outputFormat: "json" });
      const snap = JSON.parse(raw);
      renderSnap(snap);
    } catch {
      renderSnap(getSmModuleStatus());
    }
  }

  wrap.append(summaryCard, katsGrid, filesWrap);
  execSelfTest("status");
  host.append(wrap);
  return () => {};
}

// ============================================================
// Section 7: 国密专题离线科普 (getEdu + KaTeX)
// ============================================================

function normalizeEduTex(raw) {
  return String(raw ?? "").trim().replace(/\\text\{`([^`]+)`\}/g, "\\texttt{$1}");
}

function parseEduInlineFrag(line, allowBold = true) {
  const frag = document.createDocumentFragment();
  const re = allowBold
    ? /(`[^`\n]+`|\$\$[^$\n]+\$\$|\$[^$\n]+\$|\*\*(?:(?!\*\*)[^\n])+\*\*)/g
    : /(`[^`\n]+`|\$\$[^$\n]+\$\$|\$[^$\n]+\$)/g;
  const tokens = String(line ?? "").split(re);
  for (const tok of tokens) {
    if (!tok) continue;
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      frag.append(el("code", { class: "gm-inline-code" }, tok.slice(1, -1)));
    } else if (tok.startsWith("$$") && tok.endsWith("$$") && tok.length > 4) {
      frag.append(el("span", { class: "edu-math", "data-tex": normalizeEduTex(tok.slice(2, -2)) }));
    } else if (tok.startsWith("$") && tok.endsWith("$") && tok.length > 2) {
      frag.append(el("span", { class: "edu-math", "data-tex": normalizeEduTex(tok.slice(1, -1)) }));
    } else if (allowBold && tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      frag.append(el("strong", {}, parseEduInlineFrag(tok.slice(2, -2), false)));
    } else {
      frag.append(document.createTextNode(tok));
    }
  }
  return frag;
}

function renderEduRichText(text) {
  const wrap = el("div", { class: "gm-edu-paras" });
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      const end = lines.findIndex((l, idx) => idx > i && new RegExp(`^ {0,3}${fence[1][0]}{${fence[1].length},}\\s*$`).test(l));
      if (end > i) {
        wrap.append(el("pre", {}, el("code", {}, lines.slice(i + 1, end).join("\n"))));
        i = end + 1;
        continue;
      }
    }
    const singleMath = /^\s*\$\$([^$]+)\$\$\s*$/.exec(line);
    if (singleMath) {
      wrap.append(el("div", { class: "gm-edu-math-block", "data-tex": normalizeEduTex(singleMath[1]), "data-display": "1" }));
      i++;
      continue;
    }
    if (/^\s*\$\$\s*$/.test(line)) {
      const end = lines.findIndex((l, idx) => idx > i && /^\s*\$\$\s*$/.test(l));
      if (end > i) {
        wrap.append(el("div", { class: "gm-edu-math-block", "data-tex": normalizeEduTex(lines.slice(i + 1, end).join("\n")), "data-display": "1" }));
        i = end + 1;
        continue;
      }
    }
    const heading = /^\s*#{3,4}\s+(.+)$/.exec(line);
    if (heading) {
      wrap.append(el("div", { class: "gm-edu-sec-lbl" }, parseEduInlineFrag(heading[1].trim())));
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const ul = el("ul", { class: "gm-edu-tips" });
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*[-*]\s+/, "");
        ul.append(el("li", {}, parseEduInlineFrag(itemText)));
        i++;
      }
      wrap.append(ul);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const ol = el("ol", { class: "gm-edu-tips" });
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*\d+\.\s+/, "");
        ol.append(el("li", {}, parseEduInlineFrag(itemText)));
        i++;
      }
      wrap.append(ol);
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    wrap.append(el("p", {}, parseEduInlineFrag(line)));
    i++;
  }
  return wrap;
}

function buildDocsSection({ tr, onNavigateOp }) {
  const layout = el("div", { class: "gm-docs-layout" });
  const nav = el("nav", { class: "gm-docs-nav", "aria-label": tr.t("tabDocs") });
  const cardsHost = el("div", { class: "gm-docs-cards" });
  let selectedTopicId = GM_TOPIC_GUIDES[0]?.id || "sm2";
  let selectedChapterId = getChaptersForTopic(selectedTopicId)[0]?.id || GM_STANDARD_CHAPTERS[0]?.id || "";
  let catalogOpen = false;
  const topicBtns = new Map();
  let topicTicket = 0;

  function buildChapterReaderCard(topic) {
    const topicChapters = getChaptersForTopic(topic.id);
    const activeChapter =
      topicChapters.find((c) => c.id === selectedChapterId) ||
      topicChapters[0] ||
      GM_STANDARD_CHAPTERS.find((c) => c.id === selectedChapterId) ||
      GM_STANDARD_CHAPTERS[0];
    if (activeChapter) selectedChapterId = activeChapter.id;

    const card = el("section", { class: "gm-std-chapters-card" });
    const catalogWrap = el("div", { class: "gm-chapter-catalog" });

    for (const grp of GM_CHAPTER_GROUPS) {
      const grpChapters = getChaptersByGroup(grp.id);
      const pills = el("div", { class: "gm-bar-row" });
      for (const ch of grpChapters) {
        pills.append(
          el(
            "button",
            {
              type: "button",
              class: `gm-btn xs${ch.id === activeChapter?.id ? " tonal" : ""}`,
              "data-gm-chapter": ch.id,
              onclick: () => {
                selectedChapterId = ch.id;
                catalogOpen = false;
                if (ch.topicId !== selectedTopicId) {
                  renderTopic(ch.topicId, ch.id);
                } else {
                  renderTopic(selectedTopicId, ch.id);
                }
              },
            },
            `${tr.zh ? ch.volumeLabelZh : ch.volumeLabelEn} · ${tr.zh ? ch.titleZh.slice(0, 14) : ch.titleEn.slice(0, 18)}`
          )
        );
      }
      catalogWrap.append(
        el(
          "div",
          { class: "gm-chapter-grp" },
          el(
            "div",
            { class: "gm-chapter-grp-head" },
            el("strong", { text: tr.zh ? grp.titleZh : grp.titleEn }),
            el("span", { class: "gm-field-label", text: grp.standards.join(" · ") })
          ),
          pills
        )
      );
    }
    setDisclosure(catalogWrap, catalogOpen, { immediate: true });

    const toggleCatalogBtn = el(
      "button",
      {
        type: "button",
        class: "gm-btn sm",
        "data-gm-action": "toggle-chapter-catalog",
        onclick: () => {
          catalogOpen = !catalogOpen;
          setDisclosure(catalogWrap, catalogOpen);
        },
      },
      msym("list"),
      el("span", { text: tr.pair(`标准分卷总目录 (${GM_STANDARD_CHAPTERS.length} 章)`, `All Volumes (${GM_STANDARD_CHAPTERS.length})`) })
    );

    card.append(
      el(
        "div",
        { class: "gm-card-head" },
        el(
          "h3",
          { class: "gm-card-title" },
          msym("history_edu"),
          el("span", { text: tr.pair("标准分卷精讲（现行国标 / 行标离线教程）", "Standard Volume Tutorials (Offline GB/T & GM/T)") })
        ),
        toggleCatalogBtn
      ),
      catalogWrap
    );

    // Chapter tabs for current topic
    if (topicChapters.length > 0) {
      const chTabs = el("div", { class: "gm-chapter-tabs", role: "tablist" });
      for (const ch of topicChapters) {
        const isActive = ch.id === activeChapter?.id;
        chTabs.append(
          el(
            "button",
            {
              type: "button",
              role: "tab",
              class: `gm-chapter-tab${isActive ? " on" : ""}`,
              "aria-selected": isActive ? "true" : "false",
              "data-gm-chapter-tab": ch.id,
              onclick: () => {
                selectedChapterId = ch.id;
                renderTopic(selectedTopicId, ch.id);
              },
            },
            el("span", { class: "gm-chapter-vol", text: tr.zh ? ch.volumeLabelZh : ch.volumeLabelEn }),
            el("span", { text: tr.zh ? ch.titleZh : ch.titleEn })
          )
        );
      }
      card.append(chTabs);
    }

    if (activeChapter) {
      const reader = el(
        "article",
        { class: "gm-chapter-reader", "data-gm-active-chapter": activeChapter.id },
        el(
          "div",
          { class: "gm-edu-entry-head" },
          el(
            "div",
            { class: "gm-bar-row" },
            el("span", { class: "gm-badge ok", text: tr.zh ? activeChapter.volumeLabelZh : activeChapter.volumeLabelEn }),
            el("span", { class: "gm-counter-pill", text: activeChapter.standardRef })
          ),
          el(
            "div",
            { class: "gm-bar-row" },
            ...(activeChapter.tryOpIds || []).map((opId) =>
              el(
                "a",
                {
                  class: "gm-edu-link",
                  href: `#/op/${opId}`,
                  onclick: (ev) => {
                    if (typeof onNavigateOp === "function") {
                      ev.preventDefault();
                      onNavigateOp(opId);
                    }
                  },
                },
                msym("bolt"),
                el("span", { text: tr.pair(`实操 ${opId}`, `Try ${opId}`) })
              )
            )
          )
        ),
        el("h4", { class: "gm-edu-entry-title", text: tr.zh ? activeChapter.titleZh : activeChapter.titleEn }),
        el("p", { class: "gm-card-desc", text: tr.zh ? activeChapter.summaryZh : activeChapter.summaryEn }),
        renderEduRichText(tr.zh ? activeChapter.bodyZh : activeChapter.bodyEn)
      );

      if (Array.isArray(activeChapter.formulas) && activeChapter.formulas.length) {
        for (const f of activeChapter.formulas) {
          reader.append(el("div", { class: "gm-edu-math-block", "data-tex": normalizeEduTex(f.tex), "data-display": "1" }));
          const cap = tr.zh ? f.captionZh : f.captionEn;
          if (cap) reader.append(el("div", { class: "gm-field-label" }, parseEduInlineFrag(cap)));
        }
      }

      const pitfalls = tr.zh ? activeChapter.pitfallsZh : activeChapter.pitfallsEn;
      if (Array.isArray(pitfalls) && pitfalls.length) {
        reader.append(
          el("div", { class: "gm-edu-sec-lbl", text: tr.pair("工程排错与合规核查要点", "Engineering Troubleshooting & Pitfalls") }),
          el("ul", { class: "gm-edu-tips" }, ...pitfalls.map((p) => el("li", {}, parseEduInlineFrag(p))))
        );
      }

      card.append(reader);
    }

    return card;
  }

  async function renderTopic(topicId, preferredChapterId) {
    const ticket = ++topicTicket;
    selectedTopicId = topicId;
    if (preferredChapterId) selectedChapterId = preferredChapterId;
    for (const [id, btn] of topicBtns) {
      btn.classList.toggle("on", id === topicId);
    }
    const topic = GM_TOPIC_GUIDES.find((t) => t.id === topicId) || GM_TOPIC_GUIDES[0];
    cardsHost.replaceChildren();
    await eduContentReady().catch(() => null);
    if (ticket !== topicTicket) return;

    const header = el(
      "section",
      { class: "gm-docs-topic-bar" },
      el(
        "div",
        { class: "gm-card-head" },
        el("h3", { class: "gm-card-title" }, msym("menu_book"), el("span", { text: tr.zh ? topic.titleZh : topic.titleEn })),
        el("div", { class: "gm-bar-row" }, ...topic.standards.map((s) => el("span", { class: "gm-counter-pill", text: s })))
      ),
      el("p", { class: "gm-card-desc", text: tr.zh ? topic.summaryZh : topic.summaryEn })
    );
    cardsHost.append(header, buildChapterReaderCard(topic));

    const loc = tr.zh ? "zh" : "en";
    for (const opId of topic.opIds) {
      const op = getOp(opId);
      const edu = getEduSync(opId, loc);
      const opTitle = (op && op.name) || opId;
      const entry = el(
        "article",
        { class: "gm-edu-entry" },
        el(
          "div",
          { class: "gm-edu-entry-head" },
          el("h4", { class: "gm-edu-entry-title", text: opTitle }),
          el(
            "a",
            {
              class: "gm-edu-link",
              href: `#/op/${opId}`,
              onclick: (ev) => {
                if (typeof onNavigateOp === "function") {
                  ev.preventDefault();
                  onNavigateOp(opId);
                }
              },
            },
            msym("link"),
            el("span", { text: `#/op/${opId}` })
          )
        )
      );

      if (edu) {
        if (edu.what) {
          entry.append(el("div", { class: "gm-edu-sec-lbl", text: tr.pair("核心定义", "What It Is") }), renderEduRichText(edu.what));
        }
        if (edu.summary) {
          entry.append(el("div", { class: "gm-edu-sec-lbl", text: tr.pair("概述", "Summary") }), renderEduRichText(edu.summary));
        }
        if (edu.principle) {
          entry.append(el("div", { class: "gm-edu-sec-lbl", text: tr.pair("数学原理", "Principle") }), renderEduRichText(edu.principle));
        }
        if (edu.body) {
          entry.append(renderEduRichText(edu.body));
        }
        if (Array.isArray(edu.formulas) && edu.formulas.length) {
          for (const f of edu.formulas) {
            entry.append(el("div", { class: "gm-edu-math-block", "data-tex": normalizeEduTex(f.tex), "data-display": "1" }));
            if (f.caption) {
              entry.append(el("div", { class: "gm-field-label" }, parseEduInlineFrag(f.caption)));
            }
          }
        }
        if (Array.isArray(edu.tips) && edu.tips.length) {
          entry.append(
            el("div", { class: "gm-edu-sec-lbl", text: tr.pair("合规与实战要点", "Key Notes") }),
            el("ul", { class: "gm-edu-tips" }, ...edu.tips.map((tip) => el("li", {}, parseEduInlineFrag(tip))))
          );
        }
        if (Array.isArray(edu.pitfalls) && edu.pitfalls.length) {
          entry.append(
            el("div", { class: "gm-edu-sec-lbl", text: tr.pair("常见陷阱", "Pitfalls") }),
            el("ul", { class: "gm-edu-tips" }, ...edu.pitfalls.map((p) => el("li", {}, parseEduInlineFrag(p))))
          );
        } else if (typeof edu.pitfalls === "string" && edu.pitfalls.trim()) {
          entry.append(
            el("div", { class: "gm-edu-sec-lbl", text: tr.pair("常见陷阱", "Pitfalls") }),
            renderEduRichText(edu.pitfalls)
          );
        }
      } else if (op && op.desc) {
        entry.append(renderEduRichText(op.desc));
      }
      cardsHost.append(entry);
    }

    if (ticket !== topicTicket) return;
    enterSurface(cardsHost, 6, { duration: 170 });
    await renderMathIn(cardsHost).catch(() => {});
  }

  for (const topic of GM_TOPIC_GUIDES) {
    const chCount = getChaptersForTopic(topic.id).length;
    const btn = el(
      "button",
      {
        type: "button",
        class: `gm-topic-btn${topic.id === selectedTopicId ? " on" : ""}`,
        "data-gm-topic": topic.id,
        onclick: () => renderTopic(topic.id),
      },
      el("span", { class: "gm-topic-title", text: tr.zh ? topic.titleZh : topic.titleEn }),
      el("span", { class: "gm-topic-std", text: `${topic.standards.slice(0, 2).join(" · ")}${chCount ? ` · ${chCount}${tr.pair("卷", "v")}` : ""}` })
    );
    topicBtns.set(topic.id, btn);
    nav.append(btn);
  }

  layout.append(nav, cardsHost);
  renderTopic(selectedTopicId);
  return layout;
}

// ============================================================
// Public Lifecycle API
// ============================================================

export function disposeGmComplianceView() {
  if (_activeController) {
    _activeController.destroy();
    _activeController = null;
  }
}

export function renderGmComplianceView(host, options = {}) {
  if (!host) return null;
  disposeGmComplianceView();
  ensureStyles();

  let disposed = false;
  _activeHandoff = {
    onSendToHome: typeof options.onSendToHome === "function" ? options.onSendToHome : null,
    onSendToOp: typeof options.onSendToOp === "function" ? options.onSendToOp : null,
  };
  let currentSection = parseQuerySection(options);
  let currentEvalMode = parseQueryEvalMode(options);
  let sectionCleanup = () => {};
  let auditDispose = null;
  let gmEvalHandle = null;
  let gmProjectHandle = null;

  const root = el("div", { class: "gm-hub" });
  const stage = el("div", { class: "gm-stage" });

  let tr = makeTr(options.lang);

  const statusChip = el(
    "button",
    {
      type: "button",
      class: "gm-status-chip",
      onclick: () => switchSection("random"),
    },
    msym("verified_user"),
    el("span", { class: "gm-status-chip-txt", text: tr.t("statusInit") })
  );

  function refreshStatusChip(snap) {
    const s = snap || getSmModuleStatus();
    statusChip.dataset.state = s.state;
    const lbl = statusChip.querySelector(".gm-status-chip-txt");
    if (lbl) {
      lbl.textContent = s.state === "ready"
        ? tr.t("statusReady")
        : s.state === "error"
          ? tr.t("statusError")
          : s.state === "testing"
            ? tr.t("statusTesting")
            : tr.t("statusInit");
    }
  }

  async function cleanupSubViews() {
    sectionCleanup();
    sectionCleanup = () => {};
    if (auditDispose) {
      try { auditDispose(); } catch { /* ignore */ }
      auditDispose = null;
    }
    if (gmEvalHandle) {
      try { gmEvalHandle.destroy(); } catch { /* ignore */ }
      gmEvalHandle = null;
    }
    if (gmProjectHandle) {
      try { gmProjectHandle.destroy(); } catch { /* ignore */ }
      gmProjectHandle = null;
    }
  }

  const topTabsBar = el("div", {
    class: "gm-tabs",
    role: "tablist",
    "data-segment-key": "gm-hub-tabs",
  });
  const topTabBtns = new Map();

  function buildChrome() {
    tr = makeTr(options.lang);
    const existingThumb = topTabsBar.querySelector(":scope > .m3-segment-thumb");
    topTabsBar.replaceChildren();
    topTabBtns.clear();
    const tabsMeta = [
      { id: "sm", label: tr.t("tabSm"), icon: "lock" },
      { id: "asym", label: tr.t("tabAsym"), icon: "vpn_key" },
      { id: "cert", label: tr.t("tabCert"), icon: "verified_user" },
      { id: "random", label: tr.t("tabRandom"), icon: "analytics" },
      { id: "audit", label: tr.t("tabAudit"), icon: "query_stats" },
      { id: "eval", label: tr.t("tabEval"), icon: "bar_chart" },
      { id: "docs", label: tr.t("tabDocs"), icon: "menu_book" },
    ];
    for (const tab of tabsMeta) {
      const btn = el(
        "button",
        {
          type: "button",
          role: "tab",
          class: tab.id === currentSection ? "on" : "",
          "aria-selected": tab.id === currentSection ? "true" : "false",
          "data-gm-section": tab.id,
          onclick: () => switchSection(tab.id),
        },
        msym(tab.icon),
        el("span", { text: tab.label })
      );
      topTabBtns.set(tab.id, btn);
      topTabsBar.append(btn);
    }
    if (existingThumb) topTabsBar.append(existingThumb);

    const head = el(
      "header",
      { class: "gm-head" },
      el("div", { class: "gm-head-main" }, el("h1", { class: "gm-title", text: tr.t("title") })),
      el("div", { class: "gm-head-meta" }, statusChip)
    );
    refreshStatusChip();
    root.replaceChildren(head, el("div", { class: "gm-tabs-wrap" }, topTabsBar), stage);
  }

  let mountTicket = 0;
  let stageRaf = 0;

  async function mountSection(sec, ticket) {
    if (disposed || ticket !== mountTicket) return;
    await cleanupSubViews();
    if (disposed || ticket !== mountTicket) return;
    stage.replaceChildren();

    const cleanups = [];
    const registerCleanup = (fn) => cleanups.push(fn);
    sectionCleanup = () => {
      for (const fn of cleanups) {
        try { fn(); } catch { /* ignore */ }
      }
    };

    if (sec === "sm") {
      stage.append(buildSmSection({ tr, registerCleanup }));
    } else if (sec === "asym") {
      stage.append(buildAsymSection({ tr, registerCleanup }));
    } else if (sec === "cert") {
      stage.append(buildCertSection({ tr, registerCleanup }));
    } else if (sec === "random") {
      stage.append(buildRandomSection({ tr, onStatusChanged: refreshStatusChip, registerCleanup }));
    } else if (sec === "audit") {
      const embed = el("div", { class: "gm-embed-host" });
      stage.append(embed);
      try {
        const mod = await import("./cryptoAuditView.js");
        if (disposed || ticket !== mountTicket) return;
        mod.renderCryptoAuditView(embed, {
          embedded: true,
          lang: tr.lang,
          onSendToHome: options.onSendToHome,
          onSendToOp: options.onSendToOp,
        });
        auditDispose = mod.disposeCryptoAuditView;
      } catch (e) {
        if (!disposed && ticket === mountTicket) {
          embed.replaceChildren(el("pre", { class: "gm-result-box", "data-state": "error" }, String(e && e.message ? e.message : e)));
        }
      }
    } else if (sec === "eval") {
      const evalWrap = el("div", { class: "gm-stage" });
      const embed = el("div", { class: "gm-embed-host" });
      let evalSubTicket = 0;

      async function renderEvalMode(mode) {
        const subTick = ++evalSubTicket;
        currentEvalMode = mode === "project" ? "project" : "scoring";
        if (gmEvalHandle) {
          try { gmEvalHandle.destroy(); } catch { /* ignore */ }
          gmEvalHandle = null;
        }
        if (gmProjectHandle) {
          try { gmProjectHandle.destroy(); } catch { /* ignore */ }
          gmProjectHandle = null;
        }
        embed.replaceChildren();
        syncUrlSection("eval", currentEvalMode);

        try {
          if (currentEvalMode === "project") {
            const mod = await import("./gmProjectView.js");
            if (disposed || ticket !== mountTicket || subTick !== evalSubTicket) return;
            gmProjectHandle = mod.renderGmProjectView(embed, {
              lang: tr.lang,
              onSwitchToScoring: () => {
                const scoringBtn = evalSubtabs.querySelector('[data-gm-sub="scoring"]');
                if (scoringBtn) scoringBtn.click();
                else renderEvalMode("scoring");
              },
            });
          } else {
            const mod = await import("./gmEvalView.js");
            if (disposed || ticket !== mountTicket || subTick !== evalSubTicket) return;
            gmEvalHandle = mod.renderGmEvalView(embed, { embedded: true, lang: tr.lang });
          }
        } catch (e) {
          if (!disposed && ticket === mountTicket && subTick === evalSubTicket) {
            embed.replaceChildren(el("pre", { class: "gm-result-box", "data-state": "error" }, String(e && e.message ? e.message : e)));
          }
        }
      }

      const evalSubtabs = makeSubtabs(
        [
          { id: "scoring", label: tr.pair("量化评估打分", "Quantitative Scoring"), icon: "bar_chart" },
          { id: "project", label: tr.pair("密评项目工作流", "Project Workflow"), icon: "verified_user" },
        ],
        currentEvalMode,
        renderEvalMode,
        "gm-sub-eval"
      );

      evalWrap.append(evalSubtabs, embed);
      stage.append(evalWrap);
      await renderEvalMode(currentEvalMode);
    } else if (sec === "docs") {
      stage.append(buildDocsSection({ tr, onNavigateOp: options.onNavigateOp }));
    }

    enterSurface(stage, 8);
  }

  function switchSection(nextSection, { syncHash = true, immediate = false } = {}) {
    if (disposed) return;
    const sec = SECTION_IDS.includes(nextSection) ? nextSection : "sm";
    currentSection = sec;
    const ticket = ++mountTicket;
    if (stageRaf) {
      cancelAnimationFrame(stageRaf);
      stageRaf = 0;
    }

    for (const [id, btn] of topTabBtns) {
      const on = id === sec;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    }
    if (syncHash) syncUrlSection(sec);
    if (typeof options.onSectionChange === "function") options.onSectionChange(sec);

    if (immediate || typeof requestAnimationFrame !== "function") {
      mountSection(sec, ticket);
      return;
    }
    // Defer heavy DOM stage swap by one animation frame so tab indicator starts moving at 0ms.
    stageRaf = requestAnimationFrame(() => {
      stageRaf = 0;
      mountSection(sec, ticket);
    });
  }

  buildChrome();
  host.replaceChildren(root);
  switchSection(currentSection, { syncHash: false, immediate: true });
  enterSurface(root, 8);

  const stopLocale = typeof onLocaleChange === "function"
    ? onLocaleChange(() => {
      if (disposed) return;
      buildChrome();
      switchSection(currentSection, { syncHash: false, immediate: true });
    })
    : () => {};

  const controller = {
    root,
    getSection: () => currentSection,
    setSection: (sec) => switchSection(sec),
    destroy() {
      disposed = true;
      mountTicket++;
      if (stageRaf) {
        cancelAnimationFrame(stageRaf);
        stageRaf = 0;
      }
      stopLocale();
      cleanupSubViews();
      root.remove();
    },
  };
  _activeController = controller;
  return controller;
}
