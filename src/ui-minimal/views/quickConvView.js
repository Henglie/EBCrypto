/*
 * src/ui-minimal/views/quickConvView.js — 1:1 parity QuickConv (#/quickconv)
 * All 6 real tabs matching src/ui/quickConv.js:
 *   1. 程序员进制 (BigInt DEC/HEX/OCT/BIN + bit width + clickable bit grid + evalProgExpr + Base/RVA/VA)
 *   2. 编码与长度识别 (4-way synced UTF-8 / Hex / Base64 / URL + encodingLengthHint)
 *   3. 单位换算 (24 categories via unitTables.js)
 *   4. 机器码 & 汇编互转 (asmDisasm / asmAssemble)
 *   5. 金额大写 (moneyToCn)
 *   6. 日期时间计算 (dateCalc)
 */
import {
  engine,
  el,
  L,
  copyText,
  saveSanitizedDraft,
  loadSanitizedDraft,
  appState,
} from "../lib/ctx.js";

export async function renderQuickConvView(host) {
  appState.recipeQuickAdd = null;
  const draft = loadSanitizedDraft("quickconv") || {};
  let activeTab = draft.tab || "prog";

  const tabBar = el("div", { class: "min-tabs" });
  const panelHost = el("div");

  const TABS = [
    { id: "prog", label: L("1. 程序员进制", "1. Programmer Radix") },
    { id: "fourway", label: L("2. 编码与长度识别", "2. 4-Way Encoding & Length") },
    { id: "unit", label: L("3. 单位换算 (24类)", "3. Unit Converter") },
    { id: "asm", label: L("4. 机器码与汇编", "4. Machine Code & Asm") },
    { id: "money", label: L("5. 人民币金额大写", "5. CN Money") },
    { id: "date", label: L("6. 日期时间计算", "6. Date Calculator") },
  ];

  const renderTabs = () => {
    tabBar.replaceChildren(
      ...TABS.map((tb) => el("button", {
        type: "button",
        "aria-selected": String(activeTab === tb.id),
        onclick: () => {
          activeTab = tb.id;
          saveSanitizedDraft("quickconv", { tab: activeTab });
          renderTabs();
          renderTab();
        },
      }, tb.label)),
    );
  };

  async function renderTab() {
    panelHost.replaceChildren(el("p", null, L("加载中...", "Loading...")));

    if (activeTab === "prog") {
      const progMod = await engine.views.quickConv.loadProgCalc();
      let value = 0x1337n;
      let bits = 64;

      const bitSel = el("select", null, ...[8, 16, 32, 64, 128, 256].map((b) => el("option", { value: String(b), selected: b === bits }, `${b}-bit`)));
      const decInp = el("input", { type: "text" });
      const hexInp = el("input", { type: "text" });
      const octInp = el("input", { type: "text" });
      const binInp = el("input", { type: "text" });
      const exprInp = el("input", { type: "text", placeholder: L("表达式求值，如 (0x401000 + 0x120) ^ 0x55", "Expression, e.g. (0x401000 + 0x120) ^ 0x55"), style: { width: "26rem" } });
      const exprOut = el("output");
      const baseInp = el("input", { type: "text", value: "0x400000", placeholder: "Base" });
      const rvaInp = el("input", { type: "text", value: "0x1234", placeholder: "RVA" });
      const vaOut = el("code");
      const bitGrid = el("div", { class: "min-bit-grid" });

      const maskOf = (b) => (1n << BigInt(b)) - 1n;
      const syncFromVal = (source = null) => {
        const masked = value & maskOf(bits);
        if (source !== "dec") decInp.value = masked.toString(10);
        if (source !== "hex") hexInp.value = masked.toString(16).toUpperCase();
        if (source !== "oct") octInp.value = masked.toString(8);
        if (source !== "bin") binInp.value = masked.toString(2);

        // Clickable bit grid (up to 64 bits)
        const showBits = Math.min(bits, 64);
        bitGrid.replaceChildren();
        for (let b = showBits - 1; b >= 0; b--) {
          const on = ((masked >> BigInt(b)) & 1n) === 1n;
          bitGrid.append(
            el("button", {
              type: "button",
              "aria-pressed": String(on),
              onclick: () => {
                value = value ^ (1n << BigInt(b));
                syncFromVal();
              },
            }, `b${b}: ${on ? "1" : "0"}`),
          );
        }
      };

      const parseBig = (raw, radix) => {
        const s = raw.trim().replace(/[\s_]/g, "");
        if (!s) return 0n;
        if (radix === 16) return BigInt("0x" + s.replace(/^0x/i, ""));
        if (radix === 8) return BigInt("0o" + s.replace(/^0o/i, ""));
        if (radix === 2) return BigInt("0b" + s.replace(/^0b/i, ""));
        return BigInt(s);
      };

      decInp.addEventListener("input", () => { try { value = parseBig(decInp.value, 10); syncFromVal("dec"); } catch { /* wait */ } });
      hexInp.addEventListener("input", () => { try { value = parseBig(hexInp.value, 16); syncFromVal("hex"); } catch { /* wait */ } });
      octInp.addEventListener("input", () => { try { value = parseBig(octInp.value, 8); syncFromVal("oct"); } catch { /* wait */ } });
      binInp.addEventListener("input", () => { try { value = parseBig(binInp.value, 2); syncFromVal("bin"); } catch { /* wait */ } });
      bitSel.addEventListener("change", () => { bits = Number(bitSel.value) || 64; syncFromVal(); });

      const syncVa = () => {
        try {
          const b = BigInt(baseInp.value.trim() || "0");
          const r = BigInt(rvaInp.value.trim() || "0");
          vaOut.textContent = "VA = 0x" + (b + r).toString(16).toUpperCase();
        } catch { vaOut.textContent = "ERR"; }
      };
      baseInp.addEventListener("input", syncVa);
      rvaInp.addEventListener("input", syncVa);

      syncFromVal();
      syncVa();

      panelHost.replaceChildren(
        el("fieldset", null,
          el("legend", null, L("多进制同步换算", "Synced BigInt Radices")),
          el("div", { class: "min-row" }, el("label", null, L("位宽：", "Width: "), bitSel)),
          el("div", { class: "min-param-grid" },
            el("div", { class: "min-field" }, el("label", null, "DEC (10)"), decInp),
            el("div", { class: "min-field" }, el("label", null, "HEX (16)"), hexInp),
            el("div", { class: "min-field" }, el("label", null, "OCT (8)"), octInp),
            el("div", { class: "min-field min-field-wide" }, el("label", null, "BIN (2)"), binInp),
          ),
        ),
        el("fieldset", null,
          el("legend", null, L("位表达式求值", "Bitwise Expression Evaluator")),
          el("div", { class: "min-row" },
            exprInp,
            el("button", {
              type: "button",
              onclick: () => {
                try {
                  const res = progMod.evalProgExpr(exprInp.value, { bits });
                  const n = typeof res === "bigint" ? res : BigInt(res?.value ?? res ?? 0);
                  value = n;
                  syncFromVal();
                  exprOut.textContent = `= ${n.toString(10)} (0x${(n & maskOf(bits)).toString(16).toUpperCase()})`;
                } catch (e) {
                  exprOut.textContent = String(e?.message || e);
                }
              },
            }, L("求值", "Evaluate")),
            exprOut,
          ),
        ),
        el("fieldset", null,
          el("legend", null, "Base + RVA = VA"),
          el("div", { class: "min-row" }, el("label", null, "Base: ", baseInp), "+", el("label", null, "RVA: ", rvaInp), "=", vaOut),
        ),
        el("fieldset", null, el("legend", null, L("可点击位图（翻转单比特）", "Clickable Bit Grid")), bitGrid),
      );
      return;
    }

    if (activeTab === "fourway") {
      const hintMod = await engine.views.quickConv.loadEncodingLengthHint();
      const utf8Ta = el("textarea", { rows: "3", spellcheck: "false", placeholder: "UTF-8 text..." });
      const hexTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: "Hex..." });
      const b64Ta = el("textarea", { rows: "3", spellcheck: "false", placeholder: "Base64..." });
      const binTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: "01001000 01101001 (8-bit binary)..." });
      const hintHost = el("div");

      const GROUP_LABELS = {
        hash: L("哈希摘要", "Hash Digest"),
        symmetric: L("对称密钥 / 分组 / IV", "Symmetric Key / Block / IV"),
        asymmetric: L("非对称密钥 / 签名", "Asymmetric Key / Signature"),
        mac_tag: L("MAC / 认证标签", "MAC / Auth Tag"),
      };

      const updateAll = (source, raw) => {
        try {
          // 4th format is "bin8" with byteLen & categorized algorithm groups
          const res = hintMod.convertFourEncodings(raw, source);
          if (res.error) {
            hintHost.replaceChildren(el("p", null, L("解析错误：", "Parse error: ") + res.error));
            return;
          }
          if (source !== "utf8") utf8Ta.value = res.utf8Display ?? "";
          if (source !== "hex") hexTa.value = res.hex ?? "";
          if (source !== "base64") b64Ta.value = res.base64 ?? "";
          if (source !== "bin8") binTa.value = res.bin8 ?? "";
          const byteLen = Number(res.byteLen || 0);
          const bitLen = Number(res.bitLen || byteLen * 8);
          const matchObj = hintMod.matchAlgorithmsByByteLength(byteLen);
          const groups = matchObj?.groups || {};
          const items = [];
          for (const [gk, arr] of Object.entries(groups)) {
            if (!Array.isArray(arr) || !arr.length) continue;
            items.push(
              el("fieldset", null,
                el("legend", null, `${GROUP_LABELS[gk] || gk} (${arr.length})`),
                el("ul", null, ...arr.map((m) => el("li", null,
                  el("strong", null, m.name || m.id || String(m)),
                  m.isGm ? el("span", { class: "min-badge" }, " GM") : null,
                  m.note ? ` — ${m.note}` : "",
                ))),
              ),
            );
          }
          hintHost.replaceChildren(
            el("p", null, L(
              `字节长度：${byteLen} B（${bitLen} bits）· 命中 ${matchObj?.totalMatches || 0} 项密码规格（含商密 ${matchObj?.gmMatchesCount || 0} 项）`,
              `Byte length: ${byteLen} B (${bitLen} bits) · ${matchObj?.totalMatches || 0} crypto spec match(es) (${matchObj?.gmMatchesCount || 0} GM)`,
            )),
            res.warning ? el("p", null, el("small", null, res.warning)) : null,
            ...(items.length ? items : [el("p", null, L("无常见定长密码规格直接匹配。", "No standard fixed-length crypto spec match."))]),
          );
        } catch (e) {
          hintHost.replaceChildren(el("p", null, L("解析错误：", "Parse error: ") + (e?.message || e)));
        }
      };

      utf8Ta.addEventListener("input", () => updateAll("utf8", utf8Ta.value));
      hexTa.addEventListener("input", () => updateAll("hex", hexTa.value));
      b64Ta.addEventListener("input", () => updateAll("base64", b64Ta.value));
      binTa.addEventListener("input", () => updateAll("bin8", binTa.value));

      panelHost.replaceChildren(
        el("div", { class: "min-io-grid" },
          el("fieldset", null, el("legend", null, "UTF-8"), utf8Ta),
          el("fieldset", null, el("legend", null, "Hex"), hexTa),
          el("fieldset", null, el("legend", null, "Base64"), b64Ta),
          el("fieldset", null, el("legend", null, L("二进制 (8-bit)", "Binary (8-bit)")), binTa),
        ),
        hintHost,
      );
      return;
    }

    if (activeTab === "unit") {
      const ut = await engine.views.quickConv.loadUnitTables();
      const cats = ut.UNIT_CATS || [];
      let catId = cats[0]?.id || "length";
      const catSel = el("select", null, ...cats.map((c) => el("option", { value: c.id }, L(c.zh || c.name || c.id, c.en || c.name || c.id))));
      const unitSel = el("select");
      const valInp = el("input", { type: "text", value: "1" });
      const tblHost = el("div", { class: "min-table-wrap" });

      const populateUnits = () => {
        const cat = ut.getCat(catId) || cats[0];
        const units = cat?.units || [];
        // Unit entries carry { u, zh, en }
        unitSel.replaceChildren(...units.map((unit) => el("option", { value: unit.u }, `${L(unit.zh || unit.u, unit.en || unit.u)} (${unit.u})`)));
        convert();
      };
      const convert = () => {
        try {
          const qty = ut.parseQty ? ut.parseQty(valInp.value) : Number(valInp.value);
          if (qty == null || (typeof qty === "number" && !Number.isFinite(qty))) {
            tblHost.replaceChildren(el("p", null, L("请输入有效数值（支持科学计数法，如 1e3）。", "Enter a valid number.")));
            return;
          }
          // Exact arg order: convertAll(catId, qty, fromUnit)
          const rows = ut.convertAll(catId, qty, unitSel.value) || [];
          tblHost.replaceChildren(
            el("table", null,
              el("thead", null, el("tr", null, el("th", null, L("单位", "Unit")), el("th", null, L("换算结果", "Value")))),
              el("tbody", null,
                ...rows.map((r) => el("tr", null,
                  el("td", null, `${L(r.zh || r.u, r.en || r.u)} (${r.u})`),
                  el("td", null, el("code", null, String(r.text ?? r.value ?? ""))),
                )),
              ),
            ),
          );
        } catch (e) {
          tblHost.replaceChildren(el("p", null, String(e?.message || e)));
        }
      };

      catSel.addEventListener("change", () => { catId = catSel.value; populateUnits(); });
      unitSel.addEventListener("change", convert);
      valInp.addEventListener("input", convert);
      populateUnits();

      panelHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("类别：", "Category: "), catSel),
          el("label", null, L("数值：", "Value: "), valInp),
          el("label", null, L("源单位：", "From: "), unitSel),
        ),
        tblHost,
      );
      return;
    }

    if (activeTab === "asm") {
      const [disMod, asmMod] = await Promise.all([
        engine.views.quickConv.loadAsmDisasm(),
        engine.views.quickConv.loadAsmAssemble(),
      ]);
      const archs = disMod.ARCH_OPTIONS || disMod.SUPPORTED_ARCHS || ["x86-64", "x86", "arm", "arm-thumb", "arm64"];
      const archSel = el("select", null, ...archs.map((a) => {
        const v = typeof a === "object" ? a.value : a;
        const lbl = typeof a === "object" ? (a.label || a.value) : a;
        return el("option", { value: v }, lbl);
      }));
      const addrInp = el("input", { type: "text", value: "0x1000", placeholder: "Base addr" });
      const hexTa = el("textarea", { rows: "5", spellcheck: "false", value: "48 31 c0 c3", placeholder: "Machine code hex..." });
      const asmTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: "Assembly instructions..." });
      const msgOut = el("output");

      panelHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("架构：", "Arch: "), archSel),
          el("label", null, L("基址：", "Addr: "), addrInp),
          el("button", {
            type: "button",
            onclick: async () => {
              try {
                msgOut.textContent = L("反汇编中...", "Disassembling...");
                // Object invocation signature ({ text, params: { arch, base, enc } })
                const r = await disMod.asmDisasmRun({
                  text: hexTa.value,
                  params: { arch: archSel.value, base: addrInp.value, enc: "hex" },
                });
                asmTa.value = typeof r === "string" ? r : (r?.text || JSON.stringify(r, null, 2));
                msgOut.textContent = "OK ✓";
              } catch (e) { msgOut.textContent = String(e?.message || e); }
            },
          }, L("机器码 → 汇编", "Hex → Asm")),
          el("button", {
            type: "button",
            onclick: async () => {
              try {
                msgOut.textContent = L("汇编中...", "Assembling...");
                const r = await asmMod.asmAssembleRun({
                  text: asmTa.value,
                  params: { arch: archSel.value, base: addrInp.value },
                });
                hexTa.value = typeof r === "string" ? r : (r?.text || JSON.stringify(r, null, 2));
                msgOut.textContent = "OK ✓";
              } catch (e) { msgOut.textContent = String(e?.message || e); }
            },
          }, L("汇编 → 机器码", "Asm → Hex")),
          msgOut,
        ),
        el("div", { class: "min-io-grid" },
          el("fieldset", null, el("legend", null, L("机器码 (Hex)", "Machine Code (Hex)")), hexTa),
          el("fieldset", null, el("legend", null, L("汇编指令", "Assembly")), asmTa),
        ),
      );
      return;
    }

    if (activeTab === "money") {
      const mMod = await engine.views.quickConv.loadMoneyAmount();
      const inp = el("input", { type: "text", value: "123456.78", style: { width: "20rem" } });
      const out = el("pre");
      const update = () => {
        try { out.textContent = mMod.moneyToCn(inp.value); }
        catch (e) { out.textContent = String(e?.message || e); }
      };
      inp.addEventListener("input", update);
      update();
      panelHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("金额数字：", "Amount: "), inp),
          el("button", { type: "button", onclick: () => copyText(out.textContent) }, L("复制", "Copy")),
        ),
        out,
      );
      return;
    }

    if (activeTab === "date") {
      const dMod = await engine.views.quickConv.loadDateCalc();
      const d1 = el("input", { type: "date", value: new Date().toISOString().slice(0, 10) });
      const d2 = el("input", { type: "date", value: "2026-01-01" });
      const deltaInp = el("input", { type: "number", value: "30", style: { width: "7rem" } });
      const out = el("pre");
      const fmtWd = (w) => {
        if (!w) return "-";
        if (typeof w === "string") return w;
        return L(w.zh || w.en || "", w.en || w.zh || "");
      };
      const update = () => {
        try {
          // Pass "YYYY-MM-DD" strings directly with null guards
          const s1 = d1.value;
          const s2 = d2.value;
          if (!s1 || !s2) {
            out.textContent = L("请选择有效日期。", "Select valid dates.");
            return;
          }
          const wd1 = dMod.weekday(s1);
          const wd2 = dMod.weekday(s2);
          const diff = dMod.dateDiff(s2, s1);
          const delta = Number(deltaInp.value) || 0;
          const addedStr = dMod.addDays(s1, delta);
          const addedWd = addedStr ? dMod.weekday(addedStr) : null;
          const diffText = diff == null
            ? L("无法计算差值", "Invalid date diff")
            : typeof diff === "object"
              ? `${diff.days} ${L("天", "days")}${diff.ymd ? ` (${diff.ymd.years}y ${diff.ymd.months}m ${diff.ymd.days}d)` : ""}`
              : `${diff} ${L("天", "days")}`;
          const ts = Date.parse(s1 + "T00:00:00Z");
          out.textContent = [
            `${s1} (${fmtWd(wd1)}) ↔ ${s2} (${fmtWd(wd2)})`,
            `${L("日期差：", "Diff: ")}${diffText}`,
            `${s1} + (${delta}d) = ${addedStr || "-"} (${fmtWd(addedWd)})`,
            `Unix Timestamp (UTC 00:00): ${Number.isFinite(ts) ? Math.floor(ts / 1000) : "-"}`,
          ].join("\n");
        } catch (e) {
          out.textContent = String(e?.message || e);
        }
      };
      d1.addEventListener("change", update);
      d2.addEventListener("change", update);
      deltaInp.addEventListener("input", update);
      update();
      panelHost.replaceChildren(
        el("div", { class: "min-row" },
          el("label", null, L("日期 1：", "Date 1: "), d1),
          el("label", null, L("日期 2：", "Date 2: "), d2),
          el("label", null, L("加减天数：", "Add Days: "), deltaInp),
        ),
        out,
      );
    }
  }

  renderTabs();
  host.replaceChildren(
    el("h1", null, L("快速换算工作台（6 合 1）", "Quick Converter (6-in-1)")),
    tabBar,
    panelHost,
  );
  renderTab();
}
