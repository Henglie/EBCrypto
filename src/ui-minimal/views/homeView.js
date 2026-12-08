/*
 * src/ui-minimal/views/homeView.js — 1:1 parity Home Auto-Decode Workbench (#/home, #/exhaust).
 */
import {
  engine,
  el,
  L,
  STORAGE_KEYS,
  readStorage,
  formatBytes,
  copyText,
  saveSanitizedDraft,
  loadSanitizedDraft,
  appState,
  navigate,
} from "../lib/ctx.js";
import {
  openDecodeStrengthDialog,
  openTargetRegexDialog,
  openMultiFileBatchDialog,
  openExpandEditorDialog,
  openHomePinsDialog,
} from "../shell/dialogs.js";

const SAMPLES = [
  { label: "Base64", text: "ZmxhZ3tIZW5nbGllX0VCR3J5cHRvX01pbmltYWx9" },
  { label: "Hex", text: "666c61677b6865785f6465636f64655f6f6b7d" },
  { label: "ROT13", text: "synt{ebg13_grfg_synt}" },
  { label: "Morse", text: "..-. .-.. .- --. -.-.--" },
  { label: "URL+B64", text: "Wm14aFozdDFjbXhmWVRKcU5EVjl" },
];

export function renderHomeView(host, query) {
  appState.recipeQuickAdd = null;
  const draft = loadSanitizedDraft("home") || {};
  const qInput = query?.get("input");
  let currentFile = null;
  let paused = false;
  let running = false;
  let lastCandidates = [];

  const inTa = el("textarea", {
    id: "minHomeInput",
    rows: "6",
    spellcheck: "false",
    placeholder: L(
      "粘贴任意密文 / 编码串，或拖入 / 选择任意文件（图片、音频、压缩包、pcap 等）...",
      "Paste any encoded/encrypted text, or drop/select a file...",
    ),
    value: qInput != null ? qInput : (draft.input || ""),
  });

  const fileInp = el("input", { type: "file" });
  const fileBadge = el("small");
  const cribInp = el("input", {
    type: "text",
    placeholder: L("可选：目标前缀 / 关键词（如 flag{）", "Optional crib/prefix (e.g. flag{)"),
    value: draft.crib || "",
  });
  const keyInp = el("input", {
    type: "text",
    placeholder: L("可选：已知密钥 / 密码", "Optional key / password"),
    value: "",
  });
  const filterInp = el("input", {
    type: "search",
    placeholder: L("过滤结果（关键词 / 算法名）...", "Filter results..."),
  });

  const strengthSummary = el("small");
  const targetSummary = el("small");
  const statusOut = el("output", null, L("就绪", "Ready"));
  const outHost = el("div");
  const pinsHost = el("div", { class: "min-row" });

  const refreshSummaries = () => {
    const bundle = engine.smart.normalizeScopeBundle({
      text: engine.smart.loadLastConfig("text"),
      file: engine.smart.loadLastConfig("file"),
    });
    const tCfg = bundle.text || {};
    const fCfg = bundle.file || {};
    strengthSummary.textContent = L(
      `强度：文本 L${tCfg.level || "normal"} (深${tCfg.depth || 1}) / 文件 L${fCfg.level || "normal"}`,
      `Strength: Text L${tCfg.level || "normal"} (d=${tCfg.depth || 1}) / File L${fCfg.level || "normal"}`,
    );
    const tg = engine.smart.loadTargetConfig() || {};
    const activeCount = (tg.targets || []).filter((x) => x && x.enabled !== false).length;
    targetSummary.textContent = L(`自定义目标正则：${activeCount} 条`, `Target regexes: ${activeCount}`);
  };

  const renderPins = () => {
    const pins = readStorage(STORAGE_KEYS.homePins, ["base64", "hex", "url", "rot13", "morse", "caesar", "aes", "sm4"]);
    const valid = (Array.isArray(pins) ? pins : []).filter((id) => engine.getOp(id));
    pinsHost.replaceChildren(
      el("strong", null, L("常用直达：", "Pinned: ")),
      ...valid.map((id) => el("a", { class: "min-badge", href: "#/op/" + encodeURIComponent(id) }, engine.opName(engine.getOp(id)))),
      el("button", { type: "button", onclick: () => openHomePinsDialog(renderPins) }, L("编辑固定项", "Edit Pins")),
    );
  };

  const renderCandidates = (list) => {
    lastCandidates = list || [];
    const q = filterInp.value.trim().toLowerCase();
    const filtered = q
      ? lastCandidates.filter((c) => {
          const pathArr = Array.isArray(c.chain) ? c.chain : (Array.isArray(c.path) ? c.path : []);
          const pathStr = pathArr.join(" -> ") || String(c.opId || c.op || c.label || "");
          const valStr = String(c.result ?? c.text ?? c.output ?? "");
          return pathStr.toLowerCase().includes(q) || valStr.toLowerCase().includes(q);
        })
      : lastCandidates;

    if (!filtered.length) {
      outHost.replaceChildren(el("p", null, L("未命中可读结果。可尝试提高「解码强度」或点击「全量穷举」。", "No readable candidates found. Try increasing Decode Strength or Exhaustive Decode.")));
      return;
    }

    const cards = el("div", { class: "min-card-list" });
    filtered.slice(0, 80).forEach((c, idx) => {
      const pathArr = Array.isArray(c.chain) ? c.chain : (Array.isArray(c.path) ? c.path : (c.opId ? [c.opId] : (c.op ? [c.op] : [])));
      const pathLabel = pathArr.join(" → ") || c.label || L("命中", "Candidate");
      const textVal = String(c.result ?? c.text ?? c.output ?? "");
      const copyBtn = el("button", { type: "button", onclick: () => copyText(textVal, copyBtn) }, L("复制", "Copy"));
      const lastOp = c.opId || (pathArr.length ? pathArr[pathArr.length - 1].split("(")[0].trim() : null);
      const card = el("article", { class: "min-card" },
        el("div", { class: "min-row" },
          el("strong", null, `#${idx + 1} ${pathLabel}`),
          c.score != null ? el("span", { class: "min-badge" }, `score ${Math.round(c.score)}`) : null,
          (c.flagPriority || c.isFlag || c.flagHit || c.verdict === "confirmed") ? el("span", { class: "min-badge" }, "FLAG") : null,
        ),
        el("pre", null, el("code", null, textVal.slice(0, 4000))),
        el("div", { class: "min-row" },
          copyBtn,
          el("button", {
            type: "button",
            onclick: () => {
              inTa.value = textVal;
              currentFile = null;
              fileBadge.textContent = "";
              runAutoDecode();
            },
          }, L("继续下一轮解码", "Decode Next Layer")),
          lastOp && engine.getOp(lastOp)
            ? el("a", { href: `#/op/${encodeURIComponent(lastOp)}?input=${encodeURIComponent(inTa.value.slice(0, 1200))}` }, L("在工作台打开", "Open in Op"))
            : null,
        ),
      );
      cards.append(card);
    });
    outHost.replaceChildren(
      el("p", null, L(`共命中 ${filtered.length} 条结果（展示前 ${Math.min(80, filtered.length)} 条）`, `Found ${filtered.length} candidates`)),
      cards,
    );
  };

  const pauseBtn = el("button", { type: "button", disabled: true }, L("暂停", "Pause"));
  const stopBtn = el("button", { type: "button", disabled: true }, L("停止", "Cancel"));

  async function runAutoDecode() {
    saveSanitizedDraft("home", { input: inTa.value, crib: cribInp.value });
    if (currentFile) {
      await runFileAutoDecode(currentFile);
      return;
    }
    const text = inTa.value;
    if (!text.trim()) {
      statusOut.textContent = L("请先输入内容或选择文件。", "Enter input or select a file first.");
      return;
    }
    running = true;
    paused = false;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;
    statusOut.textContent = L("正在智能识别并多层解码...", "Running smart multi-layer decode...");

    try {
      const bundle = engine.smart.normalizeScopeBundle({
        text: engine.smart.loadLastConfig("text"),
        file: engine.smart.loadLastConfig("file"),
      });
      const resolved = engine.smart.resolveDecodeConfig(bundle, "text");
      const targetCfg = engine.smart.loadTargetConfig() || {};
      const opts = {
        ...(resolved.magic || {}),
        allowOps: resolved.allowOps,
        bruteOps: resolved.bruteOps,
        crib: cribInp.value.trim() || undefined,
        key: keyInp.value.trim() || undefined,
        targets: (targetCfg.targets || []).filter((t) => t && t.enabled !== false),
        onPartial: (parts) => {
          if (Array.isArray(parts) && parts.length && outHost.isConnected) {
            renderCandidates(parts);
          }
        },
        onProgress: (prog) => {
          if (prog && statusOut.isConnected) {
            statusOut.textContent = L(`解码中… ${prog.phase || ""} ${prog.done || 0}/${prog.total || 0}`, `Decoding… ${prog.phase || ""} ${prog.done || 0}/${prog.total || 0}`);
          }
        },
      };
      let res;
      try {
        res = await engine.smart.runMagic(text, opts);
      } catch (err) {
        if (err && err.cancelled) return;
        res = await engine.smart.magicDecode(text, opts);
      }
      const list = Array.isArray(res) ? res : (res?.results || res?.candidates || []);
      statusOut.textContent = L(`完成 · 命中 ${list.length} 项`, `Done · ${list.length} candidate(s)`);
      renderCandidates(list);
    } catch (e) {
      statusOut.textContent = L("解码失败：", "Decode failed: ") + (e?.message || e);
    } finally {
      running = false;
      pauseBtn.disabled = true;
      stopBtn.disabled = true;
    }
  }

  async function runFileAutoDecode(file) {
    statusOut.textContent = L(`正在分析文件 ${file.name} (${formatBytes(file.size)})...`, `Analyzing ${file.name}...`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sections = [];
    try {
      const fa = await engine.smart.loadFileAnalysis();
      if (typeof fa.analyzeFile === "function") {
        const rep = await fa.analyzeFile(bytes, { fileName: file.name, mime: file.type });
        sections.push({ label: L("文件结构与签名分析", "File Structure & Signatures"), text: typeof rep === "string" ? rep : JSON.stringify(rep, null, 2) });
      }
    } catch (e) {
      sections.push({ label: "fileAnalysis", text: String(e?.message || e) });
    }
    if (/^image\//i.test(file.type) || /\.(png|jpe?g|gif|bmp|webp)$/i.test(file.name)) {
      try {
        const ia = await engine.smart.loadImageAnalysis();
        if (typeof ia.analyzeImage === "function") {
          const rep = await ia.analyzeImage(bytes, { fileName: file.name });
          const repText = typeof rep === "string" ? rep : JSON.stringify(rep, null, 2);
          sections.push({ label: L("图像隐写与元数据自动分析", "Image Stego & Metadata"), text: repText });
          // Auto re-decode extracted LSB text snippets (mirrors main.js:1838)
          if (rep && typeof rep.lsbText === "string" && rep.lsbText.trim()) {
            const sub = await engine.smart.magicDecode(rep.lsbText, { maxDepth: 2 });
            if (Array.isArray(sub) && sub.length) {
              sections.push({ label: L("图像 LSB 提取文本二次解码", "LSB Text Secondary Decode"), text: sub[0].text || "", isFlag: sub[0].isFlag });
            }
          }
        }
      } catch { /* optional */ }
    }
    if (/^audio\//i.test(file.type) || /\.(wav|mp3|flac|ogg)$/i.test(file.name)) {
      try {
        const aa = await engine.smart.loadAudioAnalysis();
        if (typeof aa.analyzeAudio === "function") {
          const rep = await aa.analyzeAudio(bytes, { fileName: file.name });
          sections.push({ label: L("音频隐写分析", "Audio Analysis"), text: typeof rep === "string" ? rep : JSON.stringify(rep, null, 2) });
        }
      } catch { /* optional */ }
    }
    statusOut.textContent = L(`文件分析完成：${file.name}`, `File analysis finished: ${file.name}`);
    renderCandidates(sections);
  }

  async function runExhaustive() {
    const text = inTa.value;
    if (!text.trim()) return;
    statusOut.textContent = L("正在执行单层全量穷举...", "Running exhaustive decode...");
    try {
      const mod = await engine.smart.loadExhaustiveDecode();
      const res = await mod.exhaustiveDecode(text, { crib: cribInp.value.trim() || undefined });
      const hits = Array.isArray(res) ? res : (res?.hits || res?.results || []);
      statusOut.textContent = L(`穷举完成 · 命中 ${hits.length} 项`, `Exhaustive done · ${hits.length} hit(s)`);
      renderCandidates(hits);
    } catch (e) {
      statusOut.textContent = L("穷举失败：", "Exhaustive failed: ") + (e?.message || e);
    }
  }

  pauseBtn.addEventListener("click", () => {
    if (!running) return;
    paused = !paused;
    if (paused) engine.smart.pauseMagic();
    else engine.smart.resumeMagic();
    pauseBtn.textContent = paused ? L("继续", "Resume") : L("暂停", "Pause");
  });
  stopBtn.addEventListener("click", () => {
    engine.smart.cancelMagic();
    statusOut.textContent = L("已请求停止", "Cancelled");
  });

  fileInp.addEventListener("change", () => {
    const f = fileInp.files?.[0] || null;
    currentFile = f;
    fileBadge.textContent = f ? `${f.name} (${formatBytes(f.size)})` : "";
    if (f) runAutoDecode();
  });

  inTa.addEventListener("dragover", (e) => e.preventDefault());
  inTa.addEventListener("drop", (e) => {
    e.preventDefault();
    const files = e.dataTransfer?.files;
    if (!files || !files.length) return;
    if (files.length > 1) {
      openMultiFileBatchDialog({});
      return;
    }
    currentFile = files[0];
    fileBadge.textContent = `${currentFile.name} (${formatBytes(currentFile.size)})`;
    runAutoDecode();
  });
  inTa.addEventListener("input", () => saveSanitizedDraft("home", { input: inTa.value, crib: cribInp.value }));
  filterInp.addEventListener("input", () => renderCandidates(lastCandidates));

  refreshSummaries();
  renderPins();

  host.replaceChildren(
    el("h1", null, L("首页 · 一把梭智能解码", "Home · Auto Smart Decode")),
    pinsHost,
    el("fieldset", null,
      el("legend", null, L("输入文本或拖入文件", "Input Text or Drop File")),
      el("div", { class: "min-row" },
        el("strong", null, L("示例：", "Samples: ")),
        ...SAMPLES.map((s) => el("button", {
          type: "button",
          onclick: () => { currentFile = null; fileBadge.textContent = ""; inTa.value = s.text; runAutoDecode(); },
        }, s.label)),
        el("button", {
          type: "button",
          onclick: () => openExpandEditorDialog({ title: L("展开输入", "Expand Input"), value: inTa.value, onSave: (v) => { inTa.value = v; } }),
        }, L("展开编辑", "Expand")),
        el("button", { type: "button", onclick: () => { inTa.value = ""; currentFile = null; fileBadge.textContent = ""; outHost.replaceChildren(); } }, L("清空", "Clear")),
      ),
      inTa,
      el("div", { class: "min-row" },
        el("label", null, L("选择文件：", "File: "), fileInp),
        fileBadge,
        cribInp,
        keyInp,
      ),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: runAutoDecode }, L("▶ 一键智能解码", "▶ Auto Decode")),
        el("button", { type: "button", onclick: runExhaustive }, L("全量穷举", "Exhaustive Decode")),
        pauseBtn,
        stopBtn,
        el("button", { type: "button", onclick: () => openDecodeStrengthDialog(refreshSummaries) }, L("解码强度配置", "Decode Strength")),
        el("button", { type: "button", onclick: () => openTargetRegexDialog(refreshSummaries) }, L("目标正则配置", "Target Regex")),
        el("button", { type: "button", onclick: () => openMultiFileBatchDialog({}) }, L("多文件/目录批处理", "Multi-File Batch")),
      ),
      el("div", { class: "min-row" }, strengthSummary, " · ", targetSummary),
      el("p", null, statusOut),
    ),
    el("div", { class: "min-row" }, filterInp),
    outHost,
  );

  if (qInput) runAutoDecode();
}
