/*
 * src/ui-minimal/components/rsaCtfWorkbench.js — Unified Minimal Native UI RSA CTF & Smart Audit Workbench.
 *
 * Powers BOTH:
 *   1. Standalone route #/op/rsaCtfWorkbench (renderRsaCtfWorkbench)
 *   2. Embedded RSA tab inside minimal #/gm?section=audit & #/audit (renderUnifiedMinimalRsa)
 *
 * Strict architectural contract: ZERO src/core/* or src/ui/* imports.
 * Loads headless pure-JS core strictly via ../../engine/views.js (special.loadRsaCtfWorkbench).
 */

import {
  el,
  L,
  isZh,
  copyText,
  downloadBytes,
  downloadText,
  navigate,
} from "../lib/ctx.js";
import { special } from "../../engine/views.js";
import { renderEduCard } from "./eduCard.js";

const TE = new TextEncoder();

function emptyGroup() {
  return { n: "", e: "", c: "", p: "", q: "", d: "", dp: "", dq: "", phi: "", m: "", s_fault: "", hint: "" };
}

function serializeGroups(groups, existingRaw = "") {
  const lines = [];
  const multi = groups.length > 1;
  const pems = String(existingRaw || "").match(/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?-----END [A-Z0-9 ]+-----/g);
  if (pems) lines.push(...pems);
  groups.forEach((g, idx) => {
    const sfx = multi ? String(idx + 1) : "";
    for (const k of ["n", "e", "c", "p", "q", "d", "dp", "dq", "phi", "m", "s_fault", "hint"]) {
      const val = String(g[k] || "").trim();
      if (!val) continue;
      const key = (k === "m" || k === "s_fault" || k === "hint") && !multi ? k : `${k}${sfx}`;
      lines.push(`${key} = ${val}`);
    }
  });
  return lines.join("\n");
}

function parseRawIntoGroups(mod, rawText) {
  if (typeof mod.parseCryptoParams !== "function") return [emptyGroup()];
  const parsed = mod.parseCryptoParams(rawText || "");
  const v = parsed.vars || {};
  const grab = (re) => {
    const m = re.exec(String(rawText || ""));
    return m ? m[1].trim() : "";
  };
  const sFault = v.sFault !== undefined ? v.sFault.toString() : grab(/(?:^|[\s,;{])(?:s_fault|sig_fault|sfault|sig2|s_bad|fault_sig)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  const mFault = v.m !== undefined ? v.m.toString() : grab(/(?:^|[\s,;{])(?:m|msg|message|m_int)\s*[:=]\s*((?:0x)?[0-9a-fA-F_]+)/im);
  const hintRaw = v.hint !== undefined ? String(v.hint) : grab(/(?:^|\n)\s*hint\s*[:=]\s*([^\n]+)/im);
  if (parsed.groups?.length) {
    return parsed.groups.map((g, idx) => ({
      n: g.n !== undefined ? g.n.toString() : "",
      e: g.e !== undefined ? g.e.toString() : "",
      c: g.c !== undefined ? g.c.toString() : "",
      p: g.p !== undefined ? g.p.toString() : "",
      q: g.q !== undefined ? g.q.toString() : "",
      d: g.d !== undefined ? g.d.toString() : "",
      dp: g.dp !== undefined ? g.dp.toString() : "",
      dq: g.dq !== undefined ? g.dq.toString() : "",
      phi: g.phi !== undefined ? g.phi.toString() : "",
      m: g.m !== undefined ? g.m.toString() : (idx === 0 ? mFault : ""),
      s_fault: idx === 0 ? sFault : "",
      hint: g.hint !== undefined ? String(g.hint) : (idx === 0 ? (parsed.vars?.hint ? String(parsed.vars.hint) : hintRaw) : ""),
    }));
  }
  return [emptyGroup()];
}

export async function renderUnifiedMinimalRsa(host, { embedded = false, initialInput = "" } = {}) {
  host.replaceChildren(el("p", null, L("正在载入统一 RSA 攻击工作台…", "Loading Unified RSA Workbench…")));
  const mod = await special.loadRsaCtfWorkbench();
  const catalog = mod.RSA_CTF_ATTACK_CATALOG || [];
  const presets = mod.RSA_CTF_PRESETS || [];

  const pending = embedded ? null : special.takePendingRsaCtf();
  const initText = pending?.text || initialInput || "";
  const state = {
    text: initText,
    groups: initText ? parseRawIntoGroups(mod, initText) : [emptyGroup()],
    keyFiles: Array.isArray(pending?.keyFiles) ? [...pending.keyFiles] : [],
    cipherFiles: Array.isArray(pending?.cipherFiles) ? [...pending.cipherFiles] : [],
    selected: new Set(catalog.map((a) => a.id)),
    maxMs: 8000,
  };

  let syncingFromForm = false;
  let syncingFromText = false;

  const pasteTa = el("textarea", {
    rows: "6",
    spellcheck: "false",
    value: state.text,
    placeholder: L("粘贴 Python 题面（支持 n = p*q、0x10001、跨行大整数、``` 代码块）、JSON 或 PEM/DER 公私钥…", "Paste Python scripts (n = p*q, 0x10001, wrapped ints), JSON, or PEM/DER keys…"),
  });
  const budgetSel = el("select", null,
    el("option", { value: "3000" }, L("3 秒（极速）", "3s")),
    el("option", { value: "8000", selected: true }, L("8 秒（标准）", "8s")),
    el("option", { value: "20000" }, L("20 秒（深度）", "20s")),
    el("option", { value: "60000" }, L("60 秒（极限）", "60s")),
  );
  budgetSel.addEventListener("change", () => { state.maxMs = Number(budgetSel.value) || 8000; });

  const keyInp = el("input", { type: "file", multiple: true, accept: ".pem,.pub,.der,.crt,.cer,.key,.txt,.json" });
  const cipInp = el("input", { type: "file", multiple: true, accept: ".enc,.bin,.cip,.cipher,.dat,.txt,.hex,.b64" });
  const filesInfo = el("div", { class: "min-row" });
  const groupsHost = el("div");
  const readinessRow = el("div", { class: "min-row" });
  const statusEl = el("small", { style: { textAlign: "center" } }, "");
  const recoveredHost = el("div");
  const pemHost = el("div");
  const traceHost = el("div", { class: "min-table-wrap" });
  const attacksHost = el("div");

  const statusText = (s) => {
    const k = String(s || "").toLowerCase();
    const map = {
      verified_recovered: L("已恢复并验算", "Recovered"),
      heuristic_warn: L("启发命中", "Heuristic"),
      not_found_in_budget: L("预算内未命中", "Not Found"),
      skipped_recovered: L("已恢复跳过", "Skipped"),
      cancelled: L("已取消", "Cancelled"),
      not_applicable: L("不适用", "N/A"),
    };
    return map[k] || s || "-";
  };

  const payload = () => ({
    text: String(state.text || "").trim() || serializeGroups(state.groups, state.text),
    keyFiles: state.keyFiles,
    cipherFiles: state.cipherFiles,
  });

  const syncFormToPaste = () => {
    if (syncingFromText) return;
    syncingFromForm = true;
    state.text = serializeGroups(state.groups, state.text);
    pasteTa.value = state.text;
    syncingFromForm = false;
    refreshReadiness();
  };

  const applyParseToForm = () => {
    if (syncingFromForm) return;
    syncingFromText = true;
    state.groups = parseRawIntoGroups(mod, pasteTa.value);
    renderGroups();
    refreshReadiness();
    syncingFromText = false;
  };

  const renderGroups = () => {
    groupsHost.replaceChildren();
    state.groups.forEach((g, idx) => {
      const makeBox = (key, lbl, ph) => {
        const inp = el("input", {
          type: "text",
          value: g[key] || "",
          placeholder: ph,
          spellcheck: "false",
          oninput: () => { g[key] = inp.value; syncFormToPaste(); },
        });
        return el("label", { style: { display: "flex", flexDirection: "column", gap: "2px", flex: "1 1 180px" } },
          el("small", null, lbl),
          inp,
        );
      };
      const fs = el("fieldset", null,
        el("legend", null, `${L("参数组", "Group")} #${idx + 1} `,
          state.groups.length > 1
            ? el("button", { type: "button", onclick: () => { state.groups.splice(idx, 1); renderGroups(); syncFormToPaste(); } }, L("移除", "Remove"))
            : null,
        ),
        el("div", { class: "min-row" },
          makeBox("n", "n", L("模数 / 符号式 p*q", "Modulus / p*q")),
          makeBox("e", "e", "65537 / 0x10001"),
          makeBox("c", "c", L("密文 c", "Ciphertext c")),
        ),
        el("div", { class: "min-row" },
          makeBox("p", "p", L("素因子 p", "Prime p")),
          makeBox("q", "q", L("素因子 q", "Prime q")),
          makeBox("d", "d", L("私钥 d", "Private d")),
        ),
        el("details", { open: Boolean(g.dp || g.dq || g.phi || g.m || g.s_fault || g.hint) },
          el("summary", null, L("更多参数 (dp / dq / φ / m / s_fault / hint)", "More (dp / dq / φ / m / s_fault / hint)")),
          el("div", { class: "min-row" },
            makeBox("dp", "dp", "d mod (p-1)"),
            makeBox("dq", "dq", "d mod (q-1)"),
            makeBox("phi", "φ(n)", "phi"),
            makeBox("m", "m", "Bellcore m"),
            makeBox("s_fault", "s_fault", "Bellcore s_fault"),
            makeBox("hint", "hint", "delta=... / prefix=..."),
          ),
        ),
      );
      groupsHost.append(fs);
    });
  };

  const renderFiles = () => {
    filesInfo.replaceChildren();
    if (!state.keyFiles.length && !state.cipherFiles.length) return;
    filesInfo.append(el("strong", null, L("已载入文件：", "Loaded files: ")));
    state.keyFiles.forEach((f, i) => filesInfo.append(el("span", { class: "min-badge" }, `[Key] ${f.name} `, el("button", { type: "button", onclick: () => { state.keyFiles.splice(i, 1); renderFiles(); refreshReadiness(); } }, "×"))));
    state.cipherFiles.forEach((f, i) => filesInfo.append(el("span", { class: "min-badge" }, `[Cipher] ${f.name} `, el("button", { type: "button", onclick: () => { state.cipherFiles.splice(i, 1); renderFiles(); refreshReadiness(); } }, "×"))));
  };

  keyInp.addEventListener("change", async () => {
    for (const f of Array.from(keyInp.files || [])) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      state.keyFiles.push({ name: f.name, bytes, text: new TextDecoder("utf-8", { fatal: false }).decode(bytes) });
    }
    keyInp.value = "";
    renderFiles();
    refreshReadiness();
  });
  cipInp.addEventListener("change", async () => {
    for (const f of Array.from(cipInp.files || [])) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      state.cipherFiles.push({ name: f.name, bytes, text: new TextDecoder("utf-8", { fatal: false }).decode(bytes) });
    }
    cipInp.value = "";
    renderFiles();
    refreshReadiness();
  });

  const runAttacks = (overrideIds = null) => {
    const selectedAttacks = overrideIds && overrideIds.length ? overrideIds : [...state.selected];
    if (!selectedAttacks.length) {
      statusEl.textContent = L("请至少勾选 1 项攻击向量。", "Select at least 1 attack.");
      return;
    }
    try {
      const res = mod.runRsaCtfWorkbench(payload(), { selectedAttacks, maxMs: state.maxMs });
      statusEl.textContent = `${res.elapsedMs} ms · ${res.summary}`;

      recoveredHost.replaceChildren();
      const rec = res.recovered || {};
      const items = [];
      for (const pt of rec.plaintexts || []) {
        if (pt.flags?.length) items.push({ label: "Flag", value: pt.flags.join(", "), bytes: pt.bytes });
        if (pt.utf8) items.push({ label: L("恢复明文 (UTF-8)", "Plaintext (UTF-8)"), value: pt.utf8, bytes: pt.bytes });
        else if (pt.ascii) items.push({ label: L("恢复明文 (ASCII)", "Plaintext (ASCII)"), value: pt.ascii, bytes: pt.bytes });
        items.push({ label: "m (Hex)", value: `0x${pt.mHex}`, bytes: pt.bytes });
      }
      if (rec.p !== undefined) items.push({ label: "p", value: rec.p.toString() });
      if (rec.q !== undefined) items.push({ label: "q", value: rec.q.toString() });
      if (rec.factors?.length > 2) items.push({ label: "factors", value: rec.factors.map(String).join(" × ") });
      if (rec.d !== undefined) items.push({ label: "d", value: rec.d.toString() });

      const recFs = el("fieldset", null,
        el("legend", null, L("已验证恢复结果", "Verified Recovered Secrets")),
        el("div", { class: "min-row" },
          el("button", { type: "button", onclick: () => copyText(mod.formatRsaCtfReport(res, false)) }, L("复制完整报告", "Copy Report")),
          el("button", { type: "button", onclick: () => downloadText(mod.formatRsaCtfReport(res, false), "rsactf-report.txt", "text/plain;charset=utf-8") }, L("导出报告 TXT", "Export Report")),
        ),
      );
      for (const it of items) {
        recFs.append(el("div", { class: "min-row" },
          el("strong", null, it.label + ": "),
          el("code", null, it.value),
          el("button", { type: "button", onclick: () => copyText(it.value) }, L("复制", "Copy")),
          it.bytes ? el("button", { type: "button", onclick: () => downloadBytes(it.bytes, "recovered_plaintext.bin", "application/octet-stream") }, L("下载明文", "Download")) : null,
          el("button", { type: "button", onclick: () => navigate("#/home?input=" + encodeURIComponent(it.value.slice(0, 1200))) }, L("送一把梭", "Magic")),
        ));
      }
      recoveredHost.append(recFs);

      pemHost.replaceChildren();
      if (res.keyExports?.pkcs1Pem) {
        pemHost.append(el("fieldset", null,
          el("legend", null, L("恢复私钥 PEM（RFC 8017 PKCS#1 / PKCS#8）", "Recovered Private Key PEM")),
          el("div", { class: "min-row" },
            el("button", { type: "button", onclick: () => copyText(res.keyExports.pkcs1Pem) }, L("复制 PKCS#1 PEM", "Copy PKCS#1")),
            res.keyExports.pkcs8Pem ? el("button", { type: "button", onclick: () => copyText(res.keyExports.pkcs8Pem) }, L("复制 PKCS#8 PEM", "Copy PKCS#8")) : null,
            el("button", { type: "button", onclick: () => downloadBytes(TE.encode(res.keyExports.pkcs1Pem + "\n"), "recovered_rsa_private.pem", "application/x-pem-file") }, L("下载 .pem", "Download .pem")),
          ),
          el("pre", null, res.keyExports.pkcs1Pem),
        ));
      }

      traceHost.replaceChildren();
      if (res.diagnostics?.length) {
        traceHost.append(el("table", null,
          el("thead", null, el("tr", null,
            el("th", null, L("攻击向量", "Attack")),
            el("th", null, L("结论", "Status")),
            el("th", null, L("耗时", "Time")),
            el("th", null, L("依据", "Basis")),
            el("th", null, L("操作", "Action")),
          )),
          el("tbody", null, ...res.diagnostics.map((d) => el("tr", null,
            el("td", null, isZh() ? (d.nameZh || d.attackId) : (d.nameEn || d.attackId)),
            el("td", null, statusText(d.status)),
            el("td", null, `${d.elapsedMs ?? 0} ms`),
            el("td", null, d.reason || "-"),
            el("td", null, d.attackId !== "param_advisory"
              ? el("button", { type: "button", onclick: () => runAttacks([d.attackId]) }, L("复跑", "Run"))
              : "-"),
          ))),
        ));
      }
    } catch (e) {
      statusEl.textContent = String(e?.message || e);
    }
  };

  const refreshReadiness = () => {
    readinessRow.replaceChildren();
    try {
      const rec = mod.recommendWorkbenchAttacks(payload());
      const ready = rec.attacks.filter((a) => a.readiness !== "missing_param").slice(0, 10);
      if (!ready.length) {
        readinessRow.append(el("small", null, L("粘贴参数、填右侧参数格、载入 PEM/密文或点内置示例后自动显示可执行攻击。", "Paste params, fill grid, load files, or pick a preset.")));
        return;
      }
      readinessRow.append(el("strong", null, L("可执行预检（点即单跑）：", "Ready (click to run): ")));
      for (const a of ready) {
        readinessRow.append(el("button", {
          type: "button",
          onclick: () => runAttacks([a.id]),
        }, `${a.readiness === "high_hit" ? "[高] " : ""}${isZh() ? a.nameZh : a.nameEn}`));
      }
    } catch { /* ignore */ }
  };

  const renderAttacks = () => {
    attacksHost.replaceChildren();
    for (const a of catalog) {
      const chk = el("input", {
        type: "checkbox",
        checked: state.selected.has(a.id),
        onchange: () => {
          if (chk.checked) state.selected.add(a.id);
          else state.selected.delete(a.id);
        },
      });
      attacksHost.append(el("div", { class: "min-row" },
        el("label", null, chk, " ", isZh() ? a.nameZh : a.nameEn),
        el("button", { type: "button", onclick: () => runAttacks([a.id]) }, L("单跑", "Run")),
      ));
    }
  };

  pasteTa.addEventListener("input", () => {
    if (syncingFromForm) return;
    state.text = pasteTa.value;
    applyParseToForm();
  });

  const presetsRow = el("div", { class: "min-row" },
    el("strong", null, L("实战示例（点即攻破）：", "Presets: ")),
    ...presets.map((p) => el("button", {
      type: "button",
      onclick: () => {
        state.text = p.raw;
        pasteTa.value = p.raw;
        state.keyFiles = [];
        state.cipherFiles = [];
        renderFiles();
        applyParseToForm();
        runAttacks();
      },
    }, isZh() ? p.labelZh : p.labelEn)),
  );

  renderGroups();
  renderAttacks();
  refreshReadiness();

  const nodes = [];
  if (!embedded) {
    nodes.push(
      el("h1", null, L("RSA CTF 攻击与智能诊断工作台（纯前端离线 · 26 类向量）", "RSA CTF & Smart Audit Workbench (Offline · 26 Attacks)")),
      el("p", null, L(
        "自由粘贴（支持 Python 表达式如 n = p*q、跨行大整数）与结构化参数格双向同步，支持多 PEM/DER 公钥与密文文件、26 类离线攻击编排与 RFC 8017 私钥 PEM 导出。",
        "Unified offline RSA workbench with 2-way synced smart paste (incl. n = p*q & multiline ints), structured grid, multi-file PEM/cipher loader, 26 attacks, and RFC 8017 PEM export.",
      )),
    );
  }
  nodes.push(
    presetsRow,
    el("fieldset", null,
      el("legend", null, L("自由粘贴与多文件导入（与下方参数格双向同步）", "Smart Paste & Multi-File Import (2-Way Synced)")),
      pasteTa,
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: applyParseToForm }, L("解析到参数格", "Parse to Grid")),
        el("label", null, L("公钥/证书：", "Keys: "), keyInp),
        el("label", null, L("密文文件：", "Cipher: "), cipInp),
        el("label", null, L("预算：", "Budget: "), budgetSel),
        el("button", {
          type: "button",
          onclick: () => {
            state.text = "";
            pasteTa.value = "";
            state.groups = [emptyGroup()];
            state.keyFiles = [];
            state.cipherFiles = [];
            renderFiles();
            renderGroups();
            refreshReadiness();
            recoveredHost.replaceChildren();
            pemHost.replaceChildren();
            traceHost.replaceChildren();
            statusEl.textContent = "";
          },
        }, L("清空全部", "Clear All")),
      ),
      filesInfo,
    ),
    el("div", { class: "min-row" },
      el("strong", null, L("结构化 RSA 参数格：", "Structured RSA Parameters:")),
      el("button", {
        type: "button",
        onclick: () => { state.groups.push(emptyGroup()); renderGroups(); syncFormToPaste(); },
      }, L("+ 添加 RSA 参数组", "+ Add RSA Group")),
    ),
    groupsHost,
    readinessRow,
    el("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "0.35rem", marginBlock: "0.6rem" } },
      el("button", { type: "button", class: "act-btn primary", onclick: () => runAttacks() }, L("▶ 开始 RSA 智能攻破", "▶ Run RSA Attack Orchestrator")),
      statusEl,
    ),
    recoveredHost,
    pemHost,
    traceHost,
    el("details", null,
      el("summary", null, L(`攻击向量开关（${catalog.length} 项）`, `Attack Catalog (${catalog.length})`)),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => { state.selected = new Set(catalog.map((a) => a.id)); renderAttacks(); } }, L("全选", "All")),
        el("button", { type: "button", onclick: () => { state.selected.clear(); renderAttacks(); } }, L("全取消", "Clear")),
      ),
      attacksHost,
    ),
  );

  if (!embedded) {
    const eduHost = el("div");
    nodes.push(eduHost);
    host.replaceChildren(...nodes);
    renderEduCard(eduHost, "rsaCtfWorkbench");
  } else {
    host.replaceChildren(...nodes);
  }
  if (initText) runAttacks();
}

export async function renderRsaCtfWorkbench(host) {
  return renderUnifiedMinimalRsa(host, { embedded: false });
}
