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
      const urlTa = el("textarea", { rows: "3", spellcheck: "false", placeholder: "URL-encoded..." });
      const hintHost = el("div");

      const updateAll = (source, raw) => {
        try {
          const res = hintMod.convertFourEncodings(raw, source);
          if (source !== "utf8") utf8Ta.value = res.utf8 ?? "";
          if (source !== "hex") hexTa.value = res.hex ?? "";
          if (source !== "base64") b64Ta.value = res.base64 ?? "";
          if (source !== "url") urlTa.value = res.url ?? "";
          const byteLen = res.byteLength ?? (res.bytes ? res.bytes.length : 0);
          const matches = hintMod.matchAlgorithmsByByteLength(byteLen) || [];
          hintHost.replaceChildren(
            el("p", null, L(`字节长度：${byteLen} B（${byteLen * 8} bits）· 可能对应的哈希/密钥/分组规格：`, `Byte length: ${byteLen} B (${byteLen * 8} bits) · Matching crypto specs:`)),
            matches.length
              ? el("ul", null, ...matches.map((m) => el("li", null, el("strong", null, m.name || m.id || String(m)), m.note ? ` — ${m.note}` : "")))
              : el("p", null, L("无常见定长密码规格直接匹配。", "No standard fixed-length crypto spec match.")),
          );
        } catch (e) {
          hintHost.replaceChildren(el("p", null, L("解析错误：", "Parse error: ") + (e?.message || e)));
        }
      };

      utf8Ta.addEventListener("input", () => updateAll("utf8", utf8Ta.value));
      hexTa.addEventListener("input", () => updateAll("hex", hexTa.value));
      b64Ta.addEventListener("input", () => updateAll("base64", b64Ta.value));
      urlTa.addEventListener("input", () => updateAll("url", urlTa.value));

      panelHost.replaceChildren(
        el("div", { class: "min-io-grid" },
          el("fieldset", null, el("legend", null, "UTF-8"), utf8Ta),
          el("fieldset", null, el("legend", null, "Hex"), hexTa),
          el("fieldset", null, el("legend", null, "Base64"), b64Ta),
          el("fieldset", null, el("legend", null, "URL"), urlTa),
        ),
        hintHost,
      );
      return;
    }

    if (activeTab === "unit") {
      const ut = await engine.views.quickConv.loadUnitTables();
      const cats = ut.UNIT_CATS || [];
      let catId = cats[0]?.id || "length";
      const catSel = el("select", null, ...cats.map((c) => el("option", { value: c.id }, c.name || c.label || c.id)));
      const unitSel = el("select");
      const valInp = el("input", { type: "text", value: "1" });
      const tblHost = el("div", { class: "min-table-wrap" });

      const populateUnits = () => {
        const cat = ut.getCat(catId) || cats[0];
        const units = cat?.units || [];
        unitSel.replaceChildren(...units.map((u) => el("option", { value: u.id || u.key || u.sym }, `${u.name || u.label || u.id} (${u.sym || u.id})`)));
        convert();
      };
      const convert = () => {
        try {
          const rows = ut.convertAll(catId, unitSel.value, valInp.value) || [];
          tblHost.replaceChildren(
            el("table", null,
              el("thead", null, el("tr", null, el("th", null, L("单位", "Unit")), el("th", null, L("换算结果", "Value")))),
              el("tbody", null,
                ...rows.map((r) => el("tr", null,
                  el("td", null, `${r.name || r.label || r.id} (${r.sym || ""})`),
                  el("td", null, el("code", null, String(r.formatted ?? r.value ?? ""))),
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
      const archs = disMod.ARCH_OPTIONS || disMod.SUPPORTED_ARCHS || ["x86_64", "x86", "arm", "arm64"];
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
                const r = await disMod.asmDisasmRun(hexTa.value, { arch: archSel.value, addr: addrInp.value });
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
                const r = await asmMod.asmAssembleRun(asmTa.value, { arch: archSel.value, addr: addrInp.value });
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
      const update = () => {
        try {
          const p1 = dMod.parseDate(d1.value);
          const p2 = dMod.parseDate(d2.value);
          const diff = dMod.dateDiff(p2, p1);
          const added = dMod.addDays(p1, Number(deltaInp.value) || 0);
          out.textContent = [
            `${d1.value} (${dMod.weekday(p1)}) ↔ ${d2.value} (${dMod.weekday(p2)})`,
            `Diff: ${typeof diff === "object" ? JSON.stringify(diff) : diff + " days"}`,
            `${d1.value} + ${deltaInp.value}d = ${dMod.fmtDate(added)} (${dMod.weekday(added)})`,
            `Unix Timestamp (UTC 00:00): ${Math.floor(Date.parse(d1.value + "T00:00:00Z") / 1000)}`,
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
