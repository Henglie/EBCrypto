/*
 * src/ui-minimal/views/inspectView.js — 1:1 parity Universal Inspector (#/inspect)
 * All 6 tabs matching src/ui/universalViewer.js:
 *   1. 渲染全部 (JSON / XML / Escapes / DataURL / Markdown / Safe text preview)
 *   2. Hex + ASCII (byte stats, entropy, binary file drop)
 *   3. Unicode 逐字符 (grapheme/codepoint, block, plane, category, nameHint)
 *   4. 不可见字符与混淆检测 (invisibles.js + confusables.js skeleton report + strip)
 *   5. 拼字 / IDS 拆字查询 (public/data/ids.dat)
 *   6. 综合体检 / Misc (Multi-file Triage / Batch Frequency Matrix / Batch Carve & Concat)
 */
import {
  engine,
  el,
  L,
  formatBytes,
  copyText,
  downloadBytes,
  saveSanitizedDraft,
  loadSanitizedDraft,
  appState,
} from "../lib/ctx.js";
import { renderMarkdownBlocks } from "../components/eduCard.js";

let _idsTextCache = null;

export async function renderInspectView(host) {
  appState.recipeQuickAdd = null;
  const [invMod, hexMod, uniMod, confMod] = await Promise.all([
    engine.views.inspect.loadInvisibles(),
    engine.views.inspect.loadHexview(),
    engine.views.inspect.loadUnicodeNames(),
    engine.views.inspect.loadConfusables(),
  ]);

  const draft = loadSanitizedDraft("inspect") || {};
  let activeTab = draft.tab || "render";
  let fileBytes = null;
  let fileName = "";
  let triageFiles = [];
  let triageSub = "triage";
  let triageFlagRegex = "[A-Za-z0-9_]{0,16}(?:flag|ctf|key)[A-Za-z0-9_]{0,8}\\{[^}\\r\\n]{1,200}\\}";
  let triageRecursiveZip = true;
  let triageMaxDepth = 3;
  let freqSortBy = "countDesc";
  let freqJoinCase = "lower";
  let concatMode = "autoTail";
  let concatOffset = "0";
  let concatSortBy = "mtimeAsc";
  let concatOutName = "concat_out";

  const pendingFiles = engine.views.inspect.takePendingFiles?.();
  if (pendingFiles && pendingFiles.length) {
    triageFiles = pendingFiles;
    activeTab = "triage";
    triageSub = "triage";
  }

  const inTa = el("textarea", {
    rows: "6",
    spellcheck: "false",
    placeholder: L("粘贴任意文本、Unicode、JSON、转义串、DataURL，或选择单个/多个二进制文件...", "Paste text, Unicode, JSON, escapes, DataURL, or select binary file(s)..."),
    value: draft.input || "",
    oninput: () => {
      fileBytes = null;
      fileName = "";
      saveSanitizedDraft("inspect", { tab: activeTab, input: inTa.value });
      renderTab();
    },
  });

  const fileInp = el("input", { type: "file", multiple: true });
  const fileInfo = el("small");
  if (triageFiles.length) {
    fileInfo.textContent = L(`已送入 ${triageFiles.length} 个待检文件`, `${triageFiles.length} file(s) queued for triage`);
  }
  fileInp.addEventListener("change", async () => {
    const list = Array.from(fileInp.files || []);
    if (!list.length) return;
    if (list.length > 1) {
      triageFiles = [];
      for (const f of list) {
        triageFiles.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), lastModified: f.lastModified || 0 });
      }
      const total = triageFiles.reduce((a, x) => a + x.bytes.length, 0);
      fileInfo.textContent = L(`${triageFiles.length} 个文件 (${formatBytes(total)})`, `${triageFiles.length} files (${formatBytes(total)})`);
      activeTab = "triage";
      renderTabs();
      renderTab();
      return;
    }
    const f = list[0];
    fileBytes = new Uint8Array(await f.arrayBuffer());
    fileName = f.name;
    triageFiles = [{ name: f.name, bytes: fileBytes, lastModified: f.lastModified || 0 }];
    fileInfo.textContent = `${f.name} (${formatBytes(f.size)})`;
    if (activeTab !== "triage") activeTab = "hex";
    renderTabs();
    renderTab();
  });

  const tabBar = el("div", { class: "min-tabs" });
  const panelHost = el("div");

  const TABS = [
    { id: "render", label: L("1. 渲染全部", "1. Render All") },
    { id: "hex", label: L("2. Hex + ASCII", "2. Hex + ASCII") },
    { id: "unicode", label: L("3. Unicode 逐字符", "3. Unicode Chars") },
    { id: "invisible", label: L("4. 不可见与混淆字符", "4. Invisibles & Confusables") },
    { id: "ids", label: L("5. 拼字 / IDS", "5. CJK IDS") },
    { id: "triage", label: L("6. 综合体检 / Misc", "6. Misc Triage") },
  ];

  const renderTabs = () => {
    tabBar.replaceChildren(
      ...TABS.map((tb) => el("button", {
        type: "button",
        "aria-selected": String(activeTab === tb.id),
        onclick: () => {
          activeTab = tb.id;
          saveSanitizedDraft("inspect", { tab: activeTab, input: inTa.value });
          renderTabs();
          renderTab();
        },
      }, tb.label)),
    );
  };

  const renderTab = async () => {
    const txt = inTa.value;
    if (activeTab === "render") {
      const box = el("div");
      if (!txt.trim()) {
        box.append(el("p", null, L("输入文本以自动检测并安全渲染（JSON / 转义串 / DataURL / Markdown）。", "Enter text to inspect & render.")));
      } else {
        // JSON pretty
        try {
          const parsed = JSON.parse(txt);
          box.append(el("h3", null, "JSON"), el("pre", null, el("code", null, JSON.stringify(parsed, null, 2))));
        } catch { /* not json */ }
        // DataURL image preview
        const dm = txt.match(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/);
        if (dm) {
          box.append(el("h3", null, "Data URL Image"), el("img", { src: dm[0], alt: "DataURL", class: "min-preview-img" }));
        }
        // Unescape \uXXXX / \xXX
        if (/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|n|r|t)/.test(txt)) {
          const unesc = txt
            .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
            .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
            .replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t");
          box.append(el("h3", null, L("转义还原预览", "Unescaped Preview")), el("pre", null, el("code", null, unesc)));
        }
        // Safe Markdown render
        const mdHost = el("fieldset", null, el("legend", null, L("安全 Markdown 渲染", "Safe Markdown Preview")));
        renderMarkdownBlocks(mdHost, txt);
        box.append(mdHost);
      }
      panelHost.replaceChildren(box);
      return;
    }

    if (activeTab === "hex") {
      const bytes = fileBytes || new TextEncoder().encode(txt);
      const stats = hexMod.byteStats ? hexMod.byteStats(bytes) : null;
      const dump = hexMod.formatHexDump ? hexMod.formatHexDump(bytes.slice(0, 16384), { bytesPerLine: 16 }) : engine.io.bytesToHex(bytes.slice(0, 4096), { space: true });
      panelHost.replaceChildren(
        el("p", null,
          L(`长度：${bytes.length} B`, `Size: ${bytes.length} B`),
          stats?.entropy != null ? ` · ${L("香农熵", "Entropy")}: ${Number(stats.entropy).toFixed(4)} bits/B` : "",
          stats?.printable != null ? ` · ${L("可打印占比", "Printable")}: ${((stats.printable / Math.max(1, bytes.length)) * 100).toFixed(1)}%` : "",
          fileName ? ` · ${fileName}` : "",
        ),
        el("div", { class: "min-row" },
          el("button", { type: "button", onclick: () => copyText(dump) }, L("复制 Hex Dump", "Copy Hex Dump")),
        ),
        el("pre", null, el("code", null, dump)),
      );
      return;
    }

    if (activeTab === "unicode") {
      const rep = engine.inspectCharacters(txt);
      const rows = rep.items.slice(0, 600).map((it) => {
        const cp = it.decimal;
        const blk = uniMod.blockOf ? uniMod.blockOf(cp) : "";
        const pln = uniMod.planeOf ? uniMod.planeOf(cp) : "";
        const cat = uniMod.categoryOf ? uniMod.categoryOf(cp) : "";
        const hint = uniMod.nameHint ? uniMod.nameHint(cp) : "";
        return el("tr", null,
          el("td", null, String(it.index)),
          el("td", null, el("code", null, it.display)),
          el("td", null, el("code", null, it.codePoint)),
          el("td", null, el("code", null, it.utf8)),
          el("td", null, `${cat || ""} ${hint || ""}`.trim()),
          el("td", null, `${blk || ""} (${pln || ""})`),
        );
      });
      panelHost.replaceChildren(
        el("p", null, L(`总字符：${rep.totalChars} · UTF-8：${rep.utf8Bytes} B · 非 ASCII：${rep.nonAsciiCount} · 不可见：${rep.invisibleCount}`, `Chars: ${rep.totalChars} · UTF-8: ${rep.utf8Bytes} B · Non-ASCII: ${rep.nonAsciiCount} · Invisible: ${rep.invisibleCount}`)),
        el("div", { class: "min-table-wrap" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("字符", "Char")), el("th", null, "CodePoint"), el("th", null, "UTF-8"), el("th", null, L("类别/名称", "Category/Name")), el("th", null, L("区块/平面", "Block/Plane")))),
            el("tbody", null, ...rows),
          ),
        ),
      );
      return;
    }

    if (activeTab === "invisible") {
      const scanRes = invMod.scan ? invMod.scan(txt) : [];
      const hits = Array.isArray(scanRes) ? scanRes : (scanRes?.hits || scanRes?.items || []);
      const viz = invMod.visualize ? invMod.visualize(txt) : txt;
      const conf = confMod.skeletonReport ? confMod.skeletonReport(txt) : null;
      const stripped = invMod.strip ? invMod.strip(txt) : txt;
      panelHost.replaceChildren(
        ...[
          el("p", null, L(`检出不可见 / 控制 / 零宽字符：${hits.length} 处`, `Detected invisible/control chars: ${hits.length}`)),
          el("div", { class: "min-row" },
            el("button", { type: "button", onclick: () => copyText(stripped) }, L("复制去除不可见字符后的纯文本", "Copy Stripped Clean Text")),
          ),
          el("fieldset", null, el("legend", null, L("可视化高亮标记", "Visualized String")), el("pre", null, el("code", null, typeof viz === "string" ? viz : JSON.stringify(viz, null, 2)))),
          conf ? el("fieldset", null, el("legend", null, L("Unicode 混淆字 / 同形字分析（UTS #39）", "Confusable / Homoglyph Report")), el("pre", null, el("code", null, typeof conf === "string" ? conf : JSON.stringify(conf, null, 2)))) : null,
        ].filter(Boolean),
      );
      return;
    }

    if (activeTab === "ids") {
      const qInp = el("input", { type: "search", placeholder: L("输入汉字或偏旁构件（如 好 或 女 子）...", "Enter CJK char or components..."), value: txt.trim().slice(0, 20) });
      const resPre = el("pre", null, L("点击查询以检索本地 public/data/ids.dat 拆字表...", "Click Query to search local public/data/ids.dat..."));
      const doQuery = async () => {
        const q = qInp.value.trim();
        if (!q) return;
        try {
          if (!_idsTextCache) {
            const r = await fetch("public/data/ids.dat");
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            _idsTextCache = await r.text();
          }
          const terms = q.split(/\s+/).filter(Boolean);
          const matched = [];
          for (const line of _idsTextCache.split(/\r?\n/)) {
            if (!line || line.startsWith("#")) continue;
            if (terms.every((tm) => line.includes(tm))) {
              matched.push(line);
              if (matched.length >= 120) break;
            }
          }
          resPre.textContent = matched.length ? matched.join("\n") : L("未在 ids.dat 中匹配到记录。", "No matches in ids.dat.");
        } catch (e) {
          resPre.textContent = L("载入 ids.dat 失败：", "Failed to load ids.dat: ") + (e?.message || e);
        }
      };
      panelHost.replaceChildren(
        el("div", { class: "min-row" }, qInp, el("button", { type: "button", onclick: doQuery }, L("查询拼字 / IDS", "Search IDS"))),
        resPre,
      );
      if (qInp.value.trim()) doQuery();
      return;
    }

    if (activeTab === "triage") {
      const effectiveFiles = () => {
        if (triageFiles.length) return triageFiles;
        if (fileBytes && fileBytes.length) return [{ name: fileName || "input.bin", bytes: fileBytes, lastModified: Date.now() }];
        if (txt.trim()) return [{ name: "input.txt", bytes: new TextEncoder().encode(txt), text: txt, lastModified: Date.now() }];
        return [];
      };
      const subBar = el("div", { class: "min-row" },
        ...[
          { id: "triage", label: L("① 一键综合体检", "1. Auto Triage") },
          { id: "freq", label: L("② 多文件频率矩阵", "2. Batch Freq Matrix") },
          { id: "concat", label: L("③ 尾部剥离排序拼接", "3. Carve & Concat") },
        ].map((s) => el("button", {
          type: "button",
          "aria-pressed": String(triageSub === s.id),
          onclick: () => { triageSub = s.id; renderTab(); },
        }, s.label)),
        el("button", {
          type: "button",
          onclick: () => { triageFiles = []; fileInfo.textContent = ""; renderTab(); },
        }, L("清空队列", "Clear Queue")),
      );
      const resHost = el("div");

      if (triageSub === "triage") {
        const rxInp = el("input", { type: "text", value: triageFlagRegex });
        const recChk = el("input", { type: "checkbox", checked: triageRecursiveZip });
        const depthInp = el("input", { type: "number", min: "0", max: "8", value: String(triageMaxDepth), style: { width: "4.5rem" } });
        const runTriage = async () => {
          triageFlagRegex = rxInp.value;
          triageRecursiveZip = recChk.checked;
          triageMaxDepth = Number(depthInp.value) || 3;
          const files = effectiveFiles();
          if (!files.length) { resHost.replaceChildren(el("p", null, L("请在上方选择 1 个或多个文件，或输入文本。", "Select one or more files above, or enter text."))); return; }
          resHost.replaceChildren(el("p", null, L("体检运算中...", "Running triage...")));
          try {
            const mod = await engine.views.inspect.loadMiscTriage();
            const r = mod.runMiscTriage(files, { flagRegex: triageFlagRegex, recursiveZip: triageRecursiveZip, maxDepth: triageMaxDepth });
            const scannedN = r.summary?.itemCount ?? r.items?.length ?? files.length;
            const nodes = [
              el("div", { class: "min-row" },
                el("strong", null, L(`已扫描 ${scannedN} 项 · 置顶命中 ${r.hits.length} 条 · 提取产物 ${r.artifacts.length} 个`, `Scanned ${scannedN} · Hits ${r.hits.length} · Artifacts ${r.artifacts.length}`)),
                el("button", { type: "button", onclick: () => copyText(r.text) }, L("复制完整报告", "Copy Full Report")),
              ),
            ];
            if (r.hits.length) {
              nodes.push(el("fieldset", null,
                el("legend", null, L(`置顶高置信命中 (${r.hits.length})`, `Top Hits (${r.hits.length})`)),
                ...r.hits.slice(0, 60).map((h) => el("div", { class: "min-row" },
                  el("strong", null, `[${h.kind || "hit"}] ${h.path || h.source || ""}`),
                  h.detail ? el("small", null, h.detail) : null,
                  h.value ? el("code", null, String(h.value).slice(0, 400)) : null,
                  el("button", { type: "button", onclick: () => copyText(String(h.value || h.detail || "")) }, L("复制", "Copy")),
                )),
              ));
            }
            if (r.artifacts.length) {
              nodes.push(el("fieldset", null,
                el("legend", null, L(`提取 / 修复产物 (${r.artifacts.length})`, `Artifacts (${r.artifacts.length})`)),
                ...r.artifacts.slice(0, 40).map((a) => {
                  const isImg = /^image\//i.test(a.mime || "") || /\.(png|apng|gif|jpe?g|bmp|webp)$/i.test(a.name || "");
                  return el("div", { class: "min-row" },
                    el("code", null, `${a.name} (${formatBytes(a.bytes.length)})`),
                    a.reason ? el("small", null, a.reason) : null,
                    el("button", { type: "button", onclick: () => downloadBytes(a.bytes, a.name, a.mime || "application/octet-stream") }, L("下载", "Download")),
                    el("button", {
                      type: "button",
                      onclick: () => { fileBytes = a.bytes; fileName = a.name; activeTab = "hex"; renderTabs(); renderTab(); },
                    }, L("Hex 检查", "Inspect Hex")),
                    isImg ? el("button", {
                      type: "button",
                      onclick: () => { engine.views.special.setPendingStegSolve(a.bytes, a.name); location.hash = "#/op/stegSolve"; },
                    }, L("送入 StegSolve", "Open in StegSolve")) : null,
                  );
                }),
              ));
            }
            nodes.push(el("details", null, el("summary", null, L("展开完整文本报告", "Full Text Report")), el("pre", null, el("code", null, r.text))));
            resHost.replaceChildren(...nodes);
          } catch (err) {
            resHost.replaceChildren(el("p", null, L("体检失败：", "Triage failed: ") + (err?.message || err)));
          }
        };
        panelHost.replaceChildren(
          subBar,
          el("div", { class: "min-row" },
            el("label", null, L("Flag 正则：", "Flag Regex: "), rxInp),
            el("label", null, recChk, " ", L("自动修复并递归展开 ZIP", "Auto-repair & recurse ZIP")),
            el("label", null, L("深度：", "Depth: "), depthInp),
            el("button", { type: "button", onclick: runTriage }, L("开始综合体检", "Run Triage")),
          ),
          resHost,
        );
        if (effectiveFiles().length) runTriage();
        return;
      }

      if (triageSub === "freq") {
        const sortSel = el("select", null,
          el("option", { value: "countDesc", selected: freqSortBy === "countDesc" }, L("Top-1 频次降序", "Top-1 Count Desc")),
          el("option", { value: "ratioDesc", selected: freqSortBy === "ratioDesc" }, L("Top-1 占比降序", "Top-1 Ratio Desc")),
          el("option", { value: "nameAsc", selected: freqSortBy === "nameAsc" }, L("文件名自然升序", "Filename Asc")),
          el("option", { value: "entropyDesc", selected: freqSortBy === "entropyDesc" }, L("香农熵降序", "Entropy Desc")),
        );
        const caseSel = el("select", null,
          el("option", { value: "lower", selected: freqJoinCase === "lower" }, L("小写", "Lower")),
          el("option", { value: "upper", selected: freqJoinCase === "upper" }, L("大写", "Upper")),
          el("option", { value: "keep", selected: freqJoinCase === "keep" }, L("原样", "Keep")),
        );
        const runFreq = async () => {
          freqSortBy = sortSel.value;
          freqJoinCase = caseSel.value;
          const files = effectiveFiles();
          if (!files.length) { resHost.replaceChildren(el("p", null, L("请选择多个文本文件或输入分段文本。", "Select multiple files or enter sectioned text."))); return; }
          try {
            const mod = await engine.views.inspect.loadMiscTriage();
            const r = mod.runBatchFreqMatrix(files, { sortBy: freqSortBy, joinCase: freqJoinCase });
            resHost.replaceChildren(
              el("div", { class: "min-row" },
                el("strong", null, L("Top-1 拼接结果：", "Top-1 Joined: ")),
                el("code", null, r.joinedTop1 || "(empty)"),
                el("button", { type: "button", onclick: () => copyText(r.joinedTop1 || "") }, L("复制", "Copy")),
              ),
              el("div", { class: "min-table-wrap" },
                el("table", null,
                  el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("文件", "File")), el("th", null, L("字符", "Chars")), el("th", null, "Top-1"), el("th", null, L("频次", "Count")), el("th", null, L("占比", "Ratio")), el("th", null, "Top-3"), el("th", null, L("熵", "Entropy")), el("th", null, L("不可见", "Invis")))),
                  el("tbody", null, ...r.rows.map((row, i) => el("tr", null,
                    el("td", null, String(i + 1)),
                    el("td", null, row.name),
                    el("td", null, String(row.charCount)),
                    el("td", null, row.top1.char || "-"),
                    el("td", null, String(row.top1.count)),
                    el("td", null, `${(row.top1.ratio * 100).toFixed(2)}%`),
                    el("td", null, row.top3.map((x) => `${x.char}:${x.count}`).join(" ")),
                    el("td", null, row.entropy.toFixed(3)),
                    el("td", null, String(row.invisibleCount)),
                  ))),
                ),
              ),
            );
          } catch (err) {
            resHost.replaceChildren(el("p", null, String(err?.message || err)));
          }
        };
        sortSel.addEventListener("change", runFreq);
        caseSel.addEventListener("change", runFreq);
        panelHost.replaceChildren(
          subBar,
          el("div", { class: "min-row" }, sortSel, caseSel, el("button", { type: "button", onclick: runFreq }, L("生成频率矩阵", "Run Matrix"))),
          resHost,
        );
        if (effectiveFiles().length) runFreq();
        return;
      }

      // concat
      const modeSel = el("select", null,
        el("option", { value: "autoTail", selected: concatMode === "autoTail" }, L("自动剥离容器尾部", "Auto Container Tail")),
        el("option", { value: "fixedOffset", selected: concatMode === "fixedOffset" }, L("固定偏移截断", "Fixed Offset")),
        el("option", { value: "raw", selected: concatMode === "raw" }, L("整文件拼接", "Raw Concat")),
      );
      const offInp = el("input", { type: "text", value: concatOffset, placeholder: "0 / 0x100", style: { width: "6rem" } });
      const sortSel = el("select", null,
        el("option", { value: "mtimeAsc", selected: concatSortBy === "mtimeAsc" }, L("时间升序", "mtime Asc")),
        el("option", { value: "mtimeDesc", selected: concatSortBy === "mtimeDesc" }, L("时间降序", "mtime Desc")),
        el("option", { value: "nameAsc", selected: concatSortBy === "nameAsc" }, L("文件名升序", "Name Asc")),
        el("option", { value: "nameDesc", selected: concatSortBy === "nameDesc" }, L("文件名降序", "Name Desc")),
        el("option", { value: "magicFirst", selected: concatSortBy === "magicFirst" }, L("魔数优先", "Magic First")),
        el("option", { value: "sizeAsc", selected: concatSortBy === "sizeAsc" }, L("大小升序", "Size Asc")),
      );
      const outInp = el("input", { type: "text", value: concatOutName, style: { width: "8rem" } });
      const runConcat = async () => {
        concatMode = modeSel.value;
        concatOffset = offInp.value;
        concatSortBy = sortSel.value;
        concatOutName = outInp.value;
        const files = effectiveFiles();
        if (!files.length) { resHost.replaceChildren(el("p", null, L("请先选择多个待拼接文件。", "Select multiple files to carve & concat."))); return; }
        try {
          const mod = await engine.views.inspect.loadMiscTriage();
          const r = mod.runBatchCarveConcat(files, { extractMode: concatMode, skipOffset: concatOffset, sortBy: concatSortBy, outputName: concatOutName });
          resHost.replaceChildren(
            el("div", { class: "min-row" },
              el("strong", null, `${r.fileName} (${formatBytes(r.bytes.length)} · ${r.format})`),
              el("button", { type: "button", onclick: () => downloadBytes(r.bytes, r.fileName, r.mime) }, L("下载拼接产物", "Download Merged")),
              el("button", {
                type: "button",
                onclick: () => {
                  triageFiles = [{ name: r.fileName, bytes: r.bytes, lastModified: Date.now() }];
                  triageSub = "triage";
                  renderTab();
                },
              }, L("送入综合体检", "Send to Triage")),
            ),
            el("div", { class: "min-table-wrap" },
              el("table", null,
                el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("文件", "File")), el("th", null, L("源格式", "Format")), el("th", null, L("起点", "Offset")), el("th", null, L("片段", "Slice")), el("th", null, L("魔数", "Magic")))),
                el("tbody", null, ...r.parts.map((p, i) => el("tr", null,
                  el("td", null, String(i + 1)),
                  el("td", null, p.name),
                  el("td", null, p.sourceFormat),
                  el("td", null, p.offset >= 0 ? "0x" + p.offset.toString(16) : "-"),
                  el("td", null, formatBytes(p.size)),
                  el("td", null, p.headMagic || (p.hasEocd ? "ZIP-EOCD" : "-")),
                ))),
              ),
            ),
          );
        } catch (err) {
          resHost.replaceChildren(el("p", null, String(err?.message || err)));
        }
      };
      panelHost.replaceChildren(
        subBar,
        el("div", { class: "min-row" }, modeSel, offInp, sortSel, outInp, el("button", { type: "button", onclick: runConcat }, L("执行剥离拼接", "Carve & Concat"))),
        resHost,
      );
      if (effectiveFiles().length) runConcat();
    }
  };

  renderTabs();
  host.replaceChildren(
    el("h1", null, L("字符显示器 · 通用检查台", "Universal Character & Byte Inspector")),
    el("div", { class: "min-row" }, el("label", null, L("载入二进制文件：", "Binary File: "), fileInp), fileInfo),
    inTa,
    tabBar,
    panelHost,
  );
  renderTab();
}
