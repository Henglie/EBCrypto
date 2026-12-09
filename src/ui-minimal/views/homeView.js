/*
 * src/ui-minimal/views/homeView.js — 1:1 parity Home Auto-Decode Workbench (#/home, #/exhaust).
 */
import {
  engine,
  el,
  L,
  loadHomePins,
  resolveHomePin,
  isTextFile,
  formatBytes,
  copyText,
  downloadBytes,
  saveSanitizedDraft,
  loadSanitizedDraft,
  appState,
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
    const tokens = loadHomePins();
    const resolved = tokens.map(resolveHomePin).filter(Boolean);
    pinsHost.replaceChildren(
      el("strong", null, L("常用直达：", "Pinned: ")),
      ...resolved.map((p) => el("a", { class: "min-badge", href: p.route }, p.label)),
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

    // Route UTF-8 text files directly to text smart decode
    if (isTextFile(bytes, file.name)) {
      const decodedText = new TextDecoder("utf-8").decode(bytes);
      inTa.value = decodedText;
      currentFile = null;
      fileBadge.textContent = L(`已识别为文本文件 ${file.name} (${formatBytes(file.size)}) → 转文本智能解码`, `Detected text file ${file.name} → text smart decode`);
      await runAutoDecode();
      return;
    }

    const reportBlocks = [];
    const artifacts = [];
    let baseRep = null;
    try {
      const fa = await engine.smart.loadFileAnalysis();
      if (typeof fa.analyzeFile === "function") {
        // Exact contract: analyzeFile(bytes, fileNameString)
        baseRep = await fa.analyzeFile(bytes, file.name);
        if (baseRep?.sections?.length) {
          for (const sec of baseRep.sections) reportBlocks.push({ group: L("文件结构", "File Structure"), ...sec });
        } else if (baseRep) {
          reportBlocks.push({ group: L("文件结构", "File Structure"), title: baseRep.type || file.name, body: typeof baseRep === "string" ? baseRep : JSON.stringify(baseRep, null, 2) });
        }
        if (Array.isArray(baseRep?.files)) artifacts.push(...baseRep.files);
      }
    } catch (e) {
      reportBlocks.push({ group: "fileAnalysis", title: L("分析异常", "Error"), level: "warn", body: String(e?.message || e) });
    }

    const isImg = /^image\//i.test(file.type) || /\.(png|jpe?g|gif|bmp|webp|ico|tif|tiff)$/i.test(file.name);
    if (isImg) {
      try {
        const ia = await engine.smart.loadImageAnalysis();
        const fn = typeof ia.analyzeImageAsync === "function" ? ia.analyzeImageAsync : ia.analyzeImage;
        if (typeof fn === "function") {
          const rep = await fn(bytes, file.name, baseRep);
          if (rep?.sections?.length) {
            for (const sec of rep.sections) reportBlocks.push({ group: L("图像隐写", "Image Stego"), ...sec });
          } else if (rep) {
            reportBlocks.push({ group: L("图像隐写", "Image Stego"), title: L("图像分析报告", "Image Analysis"), body: typeof rep === "string" ? rep : JSON.stringify(rep, null, 2) });
          }
          if (Array.isArray(rep?.files)) artifacts.push(...rep.files);
          if (rep && typeof rep.lsbText === "string" && rep.lsbText.trim()) {
            const sub = await engine.smart.magicDecode(rep.lsbText, { maxDepth: 2 });
            if (Array.isArray(sub) && sub.length) {
              reportBlocks.push({ group: L("二次解码", "Secondary Decode"), title: L("图像 LSB 文本解码命中", "Image LSB Decode Hit"), level: "hit", body: sub[0].text || sub[0].result || "" });
            }
          }
        }
      } catch (e) {
        reportBlocks.push({ group: L("图像隐写", "Image Stego"), title: L("图像分析异常", "Image Error"), level: "warn", body: String(e?.message || e) });
      }
    }

    const isAudio = /^audio\//i.test(file.type) || /\.(wav|mp3|flac|ogg|m4a|aac)$/i.test(file.name);
    if (isAudio) {
      try {
        const aa = await engine.smart.loadAudioAnalysis();
        if (typeof aa.analyzeAudio === "function") {
          const rep = await aa.analyzeAudio(bytes, file.name, baseRep);
          if (rep?.sections?.length) {
            for (const sec of rep.sections) reportBlocks.push({ group: L("音频分析", "Audio Analysis"), ...sec });
          } else if (rep) {
            reportBlocks.push({ group: L("音频分析", "Audio Analysis"), title: L("音频隐写报告", "Audio Report"), body: typeof rep === "string" ? rep : JSON.stringify(rep, null, 2) });
          }
          if (Array.isArray(rep?.files)) artifacts.push(...rep.files);
        }
      } catch (e) {
        reportBlocks.push({ group: L("音频分析", "Audio Analysis"), title: L("音频分析异常", "Audio Error"), level: "warn", body: String(e?.message || e) });
      }
    }

    // Collect downloadable artifacts attached inside individual sections
    for (const sec of reportBlocks) {
      if (Array.isArray(sec.files)) artifacts.push(...sec.files);
      if (sec.download && sec.download.bytes) artifacts.push(sec.download);
    }

    statusOut.textContent = L(`文件分析完成：${file.name}（${reportBlocks.length} 个分析分段，${artifacts.length} 个可下载产物）`, `File analysis finished: ${file.name} (${reportBlocks.length} sections, ${artifacts.length} artifacts)`);

    const handoffRow = el("div", { class: "min-row" },
      el("button", {
        type: "button",
        onclick: () => {
          engine.views.inspect.setPendingFiles([{ name: file.name, bytes: new Uint8Array(bytes), lastModified: file.lastModified || Date.now() }]);
          location.hash = "#/inspect";
        },
      }, L("送入万能分析器 (#/inspect)", "Open in Inspector (#/inspect)")),
      isImg
        ? el("button", {
            type: "button",
            onclick: () => {
              engine.views.special.setPendingStegSolve(new Uint8Array(bytes), file.name);
              location.hash = "#/op/stegSolve";
            },
          }, L("送入 StegSolve 逐位面分析", "Open in StegSolve"))
        : null,
    );

    const artBox = artifacts.length
      ? el("fieldset", null,
          el("legend", null, L(`提取出的文件产物 (${artifacts.length})`, `Extracted Artifacts (${artifacts.length})`)),
          ...artifacts.map((a, i) => {
            const raw = a.bytes instanceof Uint8Array ? a.bytes : (Array.isArray(a.bytes) ? new Uint8Array(a.bytes) : null);
            if (!raw) return null;
            const name = a.name || a.fileName || `artifact_${i + 1}.bin`;
            return el("div", { class: "min-row" },
              el("code", null, `${name} (${formatBytes(raw.length)})`),
              el("button", { type: "button", onclick: () => downloadBytes(raw, name, a.mime || "application/octet-stream") }, L("下载", "Download")),
            );
          }).filter(Boolean),
        )
      : null;

    const secCards = el("div", { class: "min-card-list" },
      ...reportBlocks.map((sec) => {
        const bodyText = typeof sec.body === "string"
          ? sec.body
          : Array.isArray(sec.items)
            ? sec.items.map((it) => (typeof it === "string" ? it : JSON.stringify(it))).join("\n")
            : JSON.stringify(sec.body ?? sec, null, 2);
        const copyBtn = el("button", { type: "button", onclick: () => copyText(bodyText, copyBtn) }, L("复制", "Copy"));
        return el("article", { class: "min-card" },
          el("div", { class: "min-row" },
            el("strong", null, `${sec.group ? `[${sec.group}] ` : ""}${sec.title || L("分析详情", "Details")}`),
            sec.level ? el("span", { class: "min-badge" }, String(sec.level)) : null,
            copyBtn,
          ),
          el("pre", null, el("code", null, bodyText.slice(0, 6000))),
        );
      }),
    );

    outHost.replaceChildren(...[handoffRow, artBox, secCards].filter(Boolean));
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
      openMultiFileBatchDialog({ initialFiles: Array.from(files) });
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
