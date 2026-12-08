/*
 * src/ui-minimal/views/opView.js — 1:1 parity Operation Workbench (#/op/<id>).
 *
 * Mirrors src/main.js + src/ui/opWorkbench.js:
 * - Adaptive split (left config | draggable splitter | right vertical Input -> Actions -> Output)
 *   and Traditional stack honoring ebctf.opLayout
 * - Full-width expanded EDU card below with complete applyEduExample
 * - Inline family switcher, dual-dir switcher ONLY for dual ops with dynamic actionModes labels
 * - Full paramForm (sensitive textarea masking, parameterFilePolicy, visibleWhen/mode/dir)
 * - IO Coding (view + charset + keepBom + bitOrder + IN_ENC/OUT_ENC owner dedup)
 * - All 14 fields/slots multi-input ops, 62 ioMode:none ops, 4 symbol keyboards, 5 game grids,
 *   stegSolve, cryptoTryAll, requiresBridge EXE view, referenceOnly static tables
 * - Off-thread Worker execution + Cancel, autoRun:false respect, oversized output guard,
 *   multi-artifact downloads + image preview zoom, Step Trace (sm4/aes), Custom Impl,
 *   RandSecure inline toggle, LocalTokenizer status, centered Batch button, sanitized drafts.
 */
import {
  engine,
  el,
  L,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
  formatBytes,
  copyText,
  downloadBytes,
  downloadText,
  isFavorite,
  toggleFavorite,
  getOpLayoutMode,
  saveSanitizedDraft,
  loadSanitizedDraft,
  openModal,
  appState,
  navigate,
} from "../lib/ctx.js";
import { renderEduCard } from "../components/eduCard.js";
import {
  renderParamForm,
  renderSymbolKeyboard,
  renderGameGridEditor,
  renderFeedbackHistoryEditor,
  renderGamePuzzleEditor,
  renderStegSolveWorkbench,
  renderCsvBatchSection,
} from "../components/specialEditors.js";
import {
  openMultiFileBatchDialog,
  openCustomImplDialog,
  openCipherTraceDialog,
  openExpandEditorDialog,
} from "../shell/dialogs.js";

const OVERSIZED_PREVIEW_CHARS = 128 * 1024;

export async function renderOpView(host, rawOpId, query) {
  appState.recipeQuickAdd = null;
  const canonical = engine.canonicalOpId(rawOpId);
  if (canonical === "hexView") {
    navigate("#/inspect");
    return;
  }

  host.replaceChildren(el("p", null, L(`正在加载算子 ${canonical}...`, `Loading ${canonical}...`)));

  // Special virtual op: cryptoTryAll
  if (canonical === "cryptoTryAll") {
    return renderCryptoTryAllView(host, query);
  }
  // Special interactive canvas op: stegSolve
  if (canonical === "stegSolve") {
    return renderStegSolveWorkbench(host);
  }

  try {
    await engine.ensureOp(canonical);
  } catch (e) {
    host.replaceChildren(el("h1", null, L("算子加载失败", "Failed to Load Operation")), el("p", null, String(e?.message || e)));
    return;
  }

  const op = engine.getOp(canonical);
  if (!op) {
    host.replaceChildren(el("h1", null, L(`未找到算子：${rawOpId}`, `Unknown Operation: ${rawOpId}`)));
    return;
  }

  const spec = engine.getOpViewSpec(op);

  // Reference-only static table view (MT824 ruling: NO input/output/run!)
  if (spec.referenceOnly) {
    return renderReferenceOnlyView(host, op, spec);
  }

  const draft = loadSanitizedDraft("op." + op.id) || {};
  const paramValues = { ...spec.defaultParams, ...(draft.params || {}) };
  let currentDir = draft.dir && spec.directions.some((d) => d.direction === draft.dir) ? draft.dir : spec.defaultDir;
  const qDir = query?.get("dir");
  if (qDir && spec.directions.some((d) => d.direction === qDir)) currentDir = qDir;

  let currentFileBytes = null;
  let currentFileName = "";
  let currentFileMime = "";
  let lastResult = null;
  let fullOutputText = "";
  let runSeq = 0;

  // Header
  const favBtn = el("button", {
    type: "button",
    onclick: () => {
      const nowFav = toggleFavorite(op.id);
      favBtn.textContent = nowFav ? L("★ 已收藏", "★ Favorited") : L("☆ 收藏", "☆ Favorite");
      appState.navRefresh();
    },
  }, isFavorite(op.id) ? L("★ 已收藏", "★ Favorited") : L("☆ 收藏", "☆ Favorite"));

  const badges = [];
  if (spec.requiresBridge) badges.push(el("span", { class: "min-badge" }, "EXE"));
  if (spec.scope === "local-python") badges.push(el("span", { class: "min-badge" }, "Local Python"));

  const tagsRow = el("div", { class: "min-row operation-tags", "data-op-tags": op.id });
  let lastTagIdentity = "";
  const syncTags = () => {
    const items = engine.operationTagItems(op, paramValues);
    const identity = JSON.stringify(items.map(({ id, label }) => [id, label]));
    if (identity === lastTagIdentity) return;
    lastTagIdentity = identity;
    tagsRow.replaceChildren(...items.map((item) =>
      el("span", { class: "min-badge operation-tag", "data-tag": item.id, title: item.id }, "#" + item.label),
    ));
  };
  syncTags();

  const header = el("header", { class: "min-op-header" },
    el("div", { class: "min-op-title-row" },
      el("h1", null, spec.name),
      el("code", null, op.id),
      ...badges,
    ),
    tagsRow,
    el("div", { class: "min-row" },
      favBtn,
      el("button", {
        type: "button",
        onclick: () => openCustomImplDialog(op.id, () => runOp()),
      }, L("自定义实现", "Custom Code")),
      el("button", {
        type: "button",
        onclick: () => {
          const url = `${location.origin}${location.pathname}#/op/${encodeURIComponent(op.id)}?dir=${encodeURIComponent(currentDir)}`;
          copyText(url);
        },
      }, L("复制深链", "Copy Link")),
    ),
  );

  // Family inline switcher (exact Normal Edition behavior)
  let familyBar = null;
  if (spec.familyMembers && spec.familyMembers.length > 1) {
    familyBar = el("nav", { class: "min-op-family-bar", "aria-label": spec.familyName || L("同族变体", "Family Variants") },
      el("strong", null, (spec.familyName || spec.family) + ": "),
      ...spec.familyMembers.map((m) =>
        el("a", {
          class: "min-badge",
          href: "#/op/" + encodeURIComponent(m.id),
          "aria-current": m.id === op.id ? "page" : null,
        }, m.familyLabel || m.name),
      ),
    );
  }

  // Workbench geometry: adaptive split vs traditional stack
  const layoutMode = getOpLayoutMode() === "traditional" ? "stack" : "split";
  const workbench = el("div", { class: "min-op-workbench", "data-layout": layoutMode });
  const configCol = el("section", { class: "min-op-config", "aria-label": L("参数与配置", "Parameters") });
  const splitter = el("div", { class: "min-op-splitter", role: "separator", "aria-orientation": "vertical", title: L("拖动调整左右比例（双击重置）", "Drag to resize split") });
  const dataCol = el("section", { class: "min-op-data", "aria-label": L("输入与输出", "Input & Output") });

  // Restore saved split ratio
  const ratios = readStorage(STORAGE_KEYS.workbenchRatios, {});
  if (ratios[op.id] && layoutMode === "split") {
    workbench.style.setProperty("--op-config-fr", `${ratios[op.id]}fr`);
    workbench.style.setProperty("--op-data-fr", `${(2.35 - ratios[op.id]).toFixed(2)}fr`);
  }
  let splitDrag = false;
  splitter.addEventListener("pointerdown", (e) => {
    splitDrag = true;
    splitter.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  splitter.addEventListener("pointermove", (e) => {
    if (!splitDrag) return;
    const rect = workbench.getBoundingClientRect();
    const frac = Math.max(0.25, Math.min(0.65, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const leftFr = Number((frac * 2.35).toFixed(2));
    workbench.style.setProperty("--op-config-fr", `${leftFr}fr`);
    workbench.style.setProperty("--op-data-fr", `${(2.35 - leftFr).toFixed(2)}fr`);
    ratios[op.id] = leftFr;
    writeStorage(STORAGE_KEYS.workbenchRatios, ratios);
  });
  splitter.addEventListener("pointerup", () => { splitDrag = false; });
  splitter.addEventListener("dblclick", () => {
    workbench.style.removeProperty("--op-config-fr");
    workbench.style.removeProperty("--op-data-fr");
  });

  // Direction switcher (ONLY when dual-direction op, mirroring Normal Edition!)
  const dirHost = el("div");
  const renderDirControls = () => {
    if (spec.directions.length <= 1) {
      dirHost.replaceChildren();
      return;
    }
    const freshSpec = engine.getOpViewSpec(op, paramValues);
    const fs = el("fieldset", null, el("legend", null, L("操作方向", "Direction")));
    const row = el("div", { class: "min-row" });
    for (const d of freshSpec.directions) {
      row.append(
        el("label", null,
          el("input", {
            type: "radio",
            name: `mindir_${op.id}`,
            value: d.direction,
            checked: currentDir === d.direction,
            onchange: () => {
              currentDir = d.direction;
              refreshParams();
              syncTags();
              syncPrimaryLabel();
              persistDraft();
              if (spec.inputEditor?.kind === "symbol-keyboard") refreshSymbolKeyboard();
              if (spec.autoRun && !spec.isExplicitRun && !spec.isLazyRun) runOp();
            },
          }),
          " ",
          d.label,
        ),
      );
    }
    fs.append(row);
    dirHost.replaceChildren(fs);
  };

  // Parameter Form
  const paramHost = el("div");
  let paramTimer = null;
  const refreshParams = () => {
    syncIoControls();
    syncTags();
    for (const field of spec.fields || []) if (fieldContainers.has(field.key)) fieldContainers.get(field.key).hidden = !activeField(field);
    renderParamForm(paramHost, engine.getOpViewSpec(op, paramValues), paramValues, currentDir, () => {
      syncIoControls();
      syncTags();
      for (const field of spec.fields || []) if (fieldContainers.has(field.key)) fieldContainers.get(field.key).hidden = !activeField(field);
      renderDirControls();
      syncPrimaryLabel();
      persistDraft();
      if (spec.inputEditor?.kind === "symbol-keyboard") refreshSymbolKeyboard();
      puzzleEditor?.syncParams();
      if (spec.autoRun && !spec.isExplicitRun && !spec.isLazyRun) {
        clearTimeout(paramTimer);
        paramTimer = setTimeout(() => runOp(), 240);
      }
    });
  };

  // IO Coding Controls (with IN_ENC / OUT_ENC owner dedup)
  const ownsInEnc = (spec.params || []).some((p) => p.ownsInputEnc && !p.hiddenByIoView);
  const ownsOutEnc = (spec.params || []).some((p) => p.ownsOutputEnc && !p.hiddenByIoView);
  const inViews = ["text", "hex", "base64", "escaped", ...(spec.extraInputViews || [])];
  const outViews = ["text", "hex", "base64", "escaped", ...(spec.extraOutputViews || [])];
  const uniqueInViews = [...new Set(inViews)];
  const uniqueOutViews = [...new Set(outViews)];

  const inViewSel = el("select", { disabled: ownsInEnc, 'data-io-view': 'input' }, ...uniqueInViews.map((v) => el("option", { value: v }, v)));
  const outViewSel = el("select", { disabled: ownsOutEnc, 'data-io-view': 'output' }, ...uniqueOutViews.map((v) => el("option", { value: v }, v)));
  const charsetOpts = [{ label: "auto" }, ...(engine.io.CHARSETS || [])];
  const inCharsetSel = el("select", null, ...charsetOpts.map((c) => el("option", { value: c.label }, c.label)));
  const outCharsetSel = el("select", null, ...charsetOpts.map((c) => el("option", { value: c.label }, c.label)));
  const bitOrderSel = el("select", null,
    el("option", { value: "msb" }, "MSB"),
    el("option", { value: "lsb" }, "LSB"),
  );
  const keepBomChk = el("input", { type: "checkbox" });
  const ioControlKeys = { input: null, output: null };
  function syncIoControls() {
    for (const [scope, select, charset, legacyOwned] of [
      ['input', inViewSel, inCharsetSel, ownsInEnc], ['output', outViewSel, outCharsetSel, ownsOutEnc],
    ]) {
      const rule = engine.io.ioPresentationRule(op, scope, currentDir, paramValues);
      const views = ['text', 'hex', 'base64', 'escaped', ...(rule?.extraViews || [])];
      const key = JSON.stringify([currentDir, rule]);
      const owned = rule ? rule.owner === 'operation' : legacyOwned;
      select.disabled = owned; charset.disabled = owned;
      if (ioControlKeys[scope] !== key) {
        select.replaceChildren(...views.map(value => el('option', { value }, value)));
        select.value = owned ? 'text' : rule?.defaultView || 'text';
        ioControlKeys[scope] = key;
      }
      if (owned) select.value = 'text';
    }
    keepBomChk.disabled = inViewSel.disabled && outViewSel.disabled;
  }

  const ioCodingBox = spec.ioMode === "none" ? null : el("details", null,
    el("summary", null, L("I/O 编码与视图设置", "I/O Encoding & View")),
    el("div", { class: "min-row" },
      el("label", null, L("输入视图：", "In View: "), inViewSel),
      el("label", null, L("输入字符集：", "In Charset: "), inCharsetSel),
      el("label", null, L("输出视图：", "Out View: "), outViewSel),
      el("label", null, L("输出字符集：", "Out Charset: "), outCharsetSel),
      el("label", null, L("位序：", "Bit Order: "), bitOrderSel),
      el("label", null, keepBomChk, " ", L("保留 BOM", "Keep BOM")),
    ),
  );

  // RandSecure inline section (agent.md §3.1 compliance)
  let randBox = null;
  if (spec.usesRandom) {
    const curMode = engine.rand.getRandConfig().mode;
    randBox = el("fieldset", null,
      el("legend", null, L("随机源（RAND_OPS）", "Random Source")),
      el("small", null, L(`当前全局随机源：${curMode}（可在顶栏「环境」切换增强随机性）`, `Active RNG mode: ${curMode} (configure in Environment)`)),
    );
  } else if (spec.externalRand) {
    randBox = el("fieldset", null,
      el("legend", null, L("内置库随机源说明", "External Library RNG")),
      el("small", null, L(`本算子随机数由内置库（${spec.externalRandLib || "third-party"}）内部生成，不受增强随机开关接管。`, `Randomness generated internally by ${spec.externalRandLib || "vendored lib"}.`)),
    );
  }

  // Local Python Tokenizer panel
  let tokBox = null;
  if (spec.scope === "local-python") {
    const tokStatus = el("small", null, L("正在检测本机 Python 分词器环境...", "Probing local Python tokenizer..."));
    tokBox = el("fieldset", null, el("legend", null, L("本机 Python 桥状态", "Local Python Bridge")), tokStatus);
    engine.views.special.loadLocalTokenizer().then((m) => m.detectLocalTokenizers()).then((info) => {
      if (!tokStatus.isConnected) return;
      tokStatus.textContent = info?.ok
        ? L(`已检测到 Python 环境（可用后端：${(info.backends || []).join(", ") || "ready"}）`, `Python ready (${(info.backends || []).join(", ") || "ready"})`)
        : L("未检测到本机 Python 桥（需启动本机启动器并安装对应分词库）。", "Local Python bridge not detected.");
    }).catch(() => {
      if (tokStatus.isConnected) tokStatus.textContent = L("未检测到本机 Python 桥。", "Local Python bridge unavailable.");
    });
  }

  // Centered Batch Button in Config (MT828 2026-11-26 ruling: centered below params!)
  const configFooter = el("div", { class: "min-op-batch-center" },
    el("button", {
      type: "button",
      onclick: () => {
        Object.assign(paramValues, engine.getOpViewSpec(op).defaultParams);
        refreshParams();
        persistDraft();
      },
    }, L("重置参数", "Reset Params")),
    " ",
    el("button", {
      type: "button",
      onclick: () => openMultiFileBatchDialog({ opId: op.id, dir: currentDir, params: { ...paramValues } }),
    }, L("批量处理（多文件）", "Batch (Multi-File)")),
  );

  // Build Left Config Column
  configCol.append(
    ...[
      dirHost,
      paramHost,
      spec.ioMode === "none" ? el("p", null, el("small", null, L("本算子无需主输入，请配置参数后点击执行。", "This operation takes no main input; configure parameters and run."))) : null,
      ioCodingBox,
      randBox,
      tokBox,
      configFooter,
    ].filter(Boolean),
  );

  // ================= RIGHT DATA COLUMN (Input -> Action Bar -> Output) =================
  const specialInputHost = el("div");
  const fieldsMap = new Map();
  const fieldContainers = new Map();
  const activeField = field => (!field.mode || String(field.mode).split(',').includes(String(paramValues.mode)))
    && (!Array.isArray(field.directions) || field.directions.includes(currentDir));
  const setFieldValue = (area, value) => {
    area._loadGeneration = (area._loadGeneration || 0) + 1;
    area._slot = null;
    if (value && typeof value === 'object' && value.kind === 'bytes') {
      const bytes = value.value instanceof Uint8Array ? value.value : Uint8Array.from(value.value || []);
      area._slot = { kind: 'bytes', value: bytes, name: value.name || 'input.bin', mime: value.mime || 'application/octet-stream' };
      area.value = engine.io.bytesToHex(bytes);
    } else area.value = String(value && typeof value === 'object' && value.kind === 'text' ? value.value : value ?? '');
  };
  const qIn = query?.get("input");

  const inTa = el("textarea", {
    id: "ioIn",
    rows: "7",
    spellcheck: "false",
    placeholder: L("在此输入数据，或拖入 / 选择文件...", "Enter input or drop/select a file..."),
    value: qIn != null ? qIn : (draft.input || ""),
  });
  const inCount = el("small");
  let feedbackEditor = null;
  let puzzleEditor = null;
  const updateInCount = () => {
    feedbackEditor?.sync();
    puzzleEditor?.sync();
    const s = inTa.value;
    inCount.textContent = `${[...s].length} ${L("字符", "chars")} · ${new TextEncoder().encode(s).length} B` + (currentFileName ? ` · ${L("文件", "File")}: ${currentFileName} (${formatBytes(currentFileBytes?.length || 0)})` : "");
  };
  inTa.addEventListener("input", () => {
    updateInCount();
    persistDraft();
  });

  const fileInp = el("input", { type: "file", style: { display: "none" } });
  fileInp.addEventListener("change", async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    currentFileBytes = new Uint8Array(await f.arrayBuffer());
    currentFileName = f.name;
    currentFileMime = f.type || "application/octet-stream";
    updateInCount();
    if (!spec.isExplicitRun && !spec.isLazyRun) runOp();
    fileInp.value = "";
  });

  // Multi-field (`fields` / `slots`, 14 ops like rsaCrt, rsaCommonModulus, ecdsaReuseK, ssdeep, diffTool!)
  let inputSection = null;
  if (Array.isArray(spec.fields) && spec.fields.length > 0) {
    const fieldsFs = el("fieldset", null, el("legend", null, L(`多槽位输入（${spec.fields.length} 项）`, `Multi-Slot Input (${spec.fields.length} fields)`)));
    let savedFields = draft.fields;
    if (!savedFields && typeof op.inputToFields === "function") {
      try { savedFields = op.inputToFields(inTa.value, paramValues); } catch { savedFields = {}; }
    }
    savedFields ||= {};
    if (spec.fieldsMode === "slots") inTa.value = "";
    for (const f of spec.fields) {
      const fKey = f.key || f.name || f.id;
      const fLabel = f.labelKey ? engine.i18n.t(f.labelKey) : f.label || fKey;
      const ta = el("textarea", {
        rows: "3",
        spellcheck: "false",
        placeholder: f.placeholder || fLabel,
        id: 'fld_' + fKey,
        oninput: event => { event.currentTarget._slot = null; event.currentTarget._loadGeneration++; event.currentTarget.setCustomValidity(""); persistDraft(); },
      });
      setFieldValue(ta, savedFields[fKey] ?? f.default ?? '');
      fieldsMap.set(fKey, ta);
      const slotFile = el("input", { type: "file", style: { display: "none" } });
      const loadFieldFile = async file => {
        if (!file) return;
        const generation = ++ta._loadGeneration;
        const context = JSON.stringify([currentDir, paramValues.mode]);
        const isCurrent = () => ta.isConnected && generation === ta._loadGeneration && context === JSON.stringify([currentDir, paramValues.mode]);
        try {
          if (file.size > 8 * 1024 * 1024) throw new Error(L('输入文件不能超过 8 MiB。', 'Input file exceeds 8 MiB.'));
          const policy = engine.paramFile.fieldFileImport(f, paramValues, op);
          const bytes = new Uint8Array(await file.arrayBuffer());
          if (!isCurrent()) return;
          let value;
          if (policy === 'text') value = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
          else if (policy === 'bytes') value = { kind: 'bytes', value: bytes, name: file.name, mime: file.type || 'application/octet-stream' };
          else if (policy === 'image') {
            try {
              const bitmap = await createImageBitmap(new Blob([bytes])); bitmap.close();
              value = { kind: 'bytes', value: bytes, name: file.name, mime: file.type || 'application/octet-stream' };
            } catch {
              const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes).trim();
              let encoded;
              if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(text)) encoded = engine.io.b64ToBytes(text.slice(text.indexOf(',') + 1));
              else if (/^(?:[a-f0-9]{2}\s*)+$/i.test(text)) encoded = engine.io.hexToBytes(text);
              else if (/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text.replace(/\s/g, '')) && text.replace(/\s/g, '').length) encoded = engine.io.b64ToBytes(text.replace(/\s/g, ''));
              else throw new Error(L('文件不是可解码图片或本地图片编码文本。', 'Expected an image or locally encoded image text.'));
              const bitmap = await createImageBitmap(new Blob([encoded])); bitmap.close(); value = text;
            }
          } else throw new Error(L('此字段未声明文件导入方式。', 'File import is not declared for this field.'));
          if (!isCurrent()) return;
          setFieldValue(ta, value); ta.setCustomValidity(''); persistDraft();
        } catch (error) {
          if (isCurrent()) { ta.setCustomValidity(String(error.message || error)); ta.reportValidity(); }
        } finally { slotFile.value = ''; }
      };
      slotFile.addEventListener('change', () => loadFieldFile(slotFile.files?.[0]));
      ta.addEventListener('dragover', event => event.preventDefault());
      ta.addEventListener('drop', event => { event.preventDefault(); loadFieldFile(event.dataTransfer?.files?.[0]); });
      const fieldContainer = el("div", { class: "min-field min-field-wide", hidden: !activeField(f) },
        el("div", { class: "min-field-head" },
          el("label", { for: ta.id }, fLabel),
          el("div", { class: "min-row", style: { margin: "0" } },
            el("button", { type: "button", onclick: () => slotFile.click() }, L("文件", "File")),
            el("button", { type: "button", onclick: () => openExpandEditorDialog({ title: fLabel, value: ta.value, onSave: v => { setFieldValue(ta, v); persistDraft(); } }) }, L("展开", "Expand")),
            slotFile,
          ),
        ), ta,
      );
      fieldContainers.set(fKey, fieldContainer);
      fieldsFs.append(fieldContainer);
    }
    inputSection = fieldsFs;
  } else if (spec.ioMode !== "none") {
    const inFs = el("fieldset", null,
      el("legend", null, L("输入", "Input")),
      specialInputHost,
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => fileInp.click() }, L("载入文件", "Load File")),
        fileInp,
        el("button", {
          type: "button",
          onclick: async () => {
            try { inTa.value = await navigator.clipboard.readText(); updateInCount(); persistDraft(); } catch { /* ignore */ }
          },
        }, L("粘贴", "Paste")),
        el("button", { type: "button", onclick: () => { inTa.select(); } }, L("全选", "Select All")),
        el("button", { type: "button", onclick: () => openExpandEditorDialog({ title: L("展开输入", "Expand Input"), value: inTa.value, onSave: (v) => { inTa.value = v; updateInCount(); persistDraft(); } }) }, L("展开编辑", "Expand")),
        el("button", { type: "button", onclick: () => downloadText(inTa.value, `${op.id}-input.txt`) }, L("导出", "Export")),
        el("button", {
          type: "button",
          onclick: () => {
            inTa.value = "";
            currentFileBytes = null;
            currentFileName = "";
            updateInCount();
            persistDraft();
          },
        }, L("清空", "Clear")),
      ),
      inTa,
      inCount,
    );
    inTa.addEventListener("dragover", (e) => e.preventDefault());
    inTa.addEventListener("drop", async (e) => {
      e.preventDefault();
      const files = e.dataTransfer?.files;
      if (!files || !files.length) return;
      if (files.length > 1) {
        openMultiFileBatchDialog({ opId: op.id, dir: currentDir, params: { ...paramValues } });
        return;
      }
      currentFileBytes = new Uint8Array(await files[0].arrayBuffer());
      currentFileName = files[0].name;
      currentFileMime = files[0].type || "application/octet-stream";
      updateInCount();
    });
    inputSection = inFs;
  }

  // Symbol keyboard / Game grid / Game puzzle mount
  const refreshSymbolKeyboard = () => {
    if (spec.inputEditor?.kind === "symbol-keyboard") {
      renderSymbolKeyboard(
        specialInputHost,
        op.id,
        paramValues,
        (text) => { inTa.value = text; currentFileBytes = null; currentFileName = ""; updateInCount(); persistDraft(); },
        () => inTa.value,
      );
    }
  };
  refreshSymbolKeyboard();
  if (spec.inputEditor?.kind !== "game-puzzle" && (spec.inputEditor?.kind === "game-grid" || /^dcode-extras-.*\/game-/.test(op.id) || ["sudoku", "lightsOut", "taquin", "latinSquare", "takuzu"].includes(op.id))) {
    renderGameGridEditor(specialInputHost, op, () => inTa.value, (v) => { inTa.value = v; updateInCount(); persistDraft(); });
  }

  feedbackEditor = await renderFeedbackHistoryEditor(specialInputHost, op, () => inTa.value, value => { inTa.value = value; currentFileBytes = null; currentFileName = ""; updateInCount(); persistDraft(); }, () => runOp());
  if (feedbackEditor) { const details = el("details", null, el("summary", null, L("导入或查看文本", "Import or view text"))); inTa.replaceWith(details); details.append(inTa); }

  if (spec.inputEditor?.kind === "game-puzzle") {
    if (fieldsMap.size > 0 && inputSection) {
      const legacyDet = el("details", null, el("summary", null, L("导入或查看字段文本", "Import or view legacy fields")));
      for (const fc of fieldContainers.values()) legacyDet.append(fc);
      inputSection.append(specialInputHost, legacyDet);
    }
    puzzleEditor = await renderGamePuzzleEditor(
      specialInputHost,
      op,
      () => inTa.value,
      (value) => { inTa.value = value; currentFileBytes = null; currentFileName = ""; updateInCount(); persistDraft(); },
      () => paramValues,
      (patch) => {
        Object.assign(paramValues, patch);
        for (const [k, v] of Object.entries(patch)) {
          const ctrl = document.getElementById(`minp_${op.id}_${k}`);
          if (ctrl && ctrl.value !== String(v)) ctrl.value = String(v);
        }
      },
      () => runOp(),
      fieldsMap,
    );
    if (puzzleEditor && fieldsMap.size === 0) {
      const details = el("details", null, el("summary", null, L("导入或查看文本", "Import or view text")));
      inTa.replaceWith(details);
      details.append(inTa);
    }
  }

  // Centered Action Bar (Primary Run + Cancel + Swap + Step Trace!)
  const runBtn = el("button", { type: "button", class: "act-btn primary", onclick: () => runOp() });
  const cancelBtn = el("button", {
    type: "button",
    hidden: true,
    onclick: () => {
      engine.forceCancelOpRun();
      cancelBtn.hidden = true;
      statusOut.textContent = L("已强制终止计算。", "Execution cancelled.");
    },
  }, L("取消计算", "Cancel"));

  const syncPrimaryLabel = () => {
    const lbl = engine.actionLabel(op, currentDir, paramValues);
    runBtn.textContent = `▶ ${lbl} (Ctrl+Enter)`;
  };
  syncPrimaryLabel();

  const swapBtn = spec.ioMode === "none" || fieldsMap.size > 0
    ? null
    : el("button", {
        type: "button",
        onclick: () => {
          inTa.value = fullOutputText || outTa.value;
          currentFileBytes = null;
          currentFileName = "";
          updateInCount();
          if (spec.directions.length === 2) {
            const other = spec.directions.find((d) => d.direction !== currentDir);
            if (other) currentDir = other.direction;
            renderDirControls();
            syncPrimaryLabel();
          }
          persistDraft();
        },
      }, L("⇅ 输出→输入", "⇅ Output → Input"));

  const traceBtn = (op.id === "sm4" || op.id === "aes" || op.id === "cipherStepTrace")
    ? el("button", {
        type: "button",
        onclick: () => openCipherTraceDialog({
          algo: op.id === "aes" ? "aes" : "sm4",
          dir: currentDir === "decode" ? "decrypt" : "encrypt",
        }),
      }, L("逐轮演示", "Step Trace"))
    : null;

  const actionBar = el("div", { class: "min-op-actions-center" }, runBtn, cancelBtn, swapBtn, traceBtn);

  // Output Pane
  const outTa = el("textarea", { id: "ioOut", rows: "8", readOnly: true, spellcheck: "false" });
  const statusOut = el("output", null, spec.isLazyRun ? (spec.lazyRunHint || L("点击执行开始运算。", "Click Run to execute.")) : L("就绪", "Ready"));
  const warnBox = el("div");
  const artifactsHost = el("div");
  const copyOutBtn = el("button", { type: "button", onclick: () => copyText(fullOutputText || outTa.value, copyOutBtn) }, L("复制输出", "Copy Output"));

  const outFs = el("fieldset", null,
    el("legend", null, L("输出", "Output")),
    el("div", { class: "min-row" },
      copyOutBtn,
      el("button", { type: "button", onclick: () => openExpandEditorDialog({ title: L("展开输出", "Expand Output"), value: fullOutputText || outTa.value, readOnly: true }) }, L("展开查看", "Expand")),
      el("button", { type: "button", onclick: () => downloadText(fullOutputText || outTa.value, `${op.id}-output.txt`) }, L("导出文本", "Download Text")),
      el("button", {
        type: "button",
        onclick: () => {
          if (!lastResult) return;
          const rep = engine.buildOpReport({
            opId: op.id,
            dir: currentDir,
            input: inTa.value,
            fileName: currentFileName,
            params: paramValues,
            result: lastResult,
          });
          downloadText(rep.markdown, rep.fileName, "text/markdown;charset=utf-8");
        },
      }, L("导出脱敏报告 .md", "Export Report .md")),
      el("button", {
        type: "button",
        onclick: () => navigate(`#/home?input=${encodeURIComponent((fullOutputText || outTa.value).slice(0, 1500))}`),
      }, L("送首页继续解", "Send to Home")),
    ),
    outTa,
    el("p", null, statusOut),
    warnBox,
    artifactsHost,
  );

  dataCol.append(...[inputSection, actionBar, outFs].filter(Boolean));

  // CSV Batch section (below output inside dataCol or full width)
  const csvHost = el("div");
  renderCsvBatchSection(csvHost, op, currentDir, paramValues);

  // Full-width always-expanded EDU Card below workbench
  const eduHost = el("div");

  workbench.append(configCol, splitter, dataCol);

  function collectFields() {
    if (!fieldsMap.size) return null;
    const obj = {};
    for (const [k, ta] of fieldsMap) {
      const field = spec.fields.find(item => item.key === k);
      if (!activeField(field)) continue;
      obj[k] = ta._slot ? { ...ta._slot, value: Array.from(ta._slot.value) } : ta.value;
    }
    return obj;
  }

  function persistDraft() {
    saveSanitizedDraft("op." + op.id, {
      dir: currentDir,
      input: inTa.value,
      params: { ...paramValues },
      fields: collectFields() || undefined,
    }, op);
  }

  async function runOp() {
    let preparedPuzzle = null;
    try {
      feedbackEditor?.prepare();
      preparedPuzzle = puzzleEditor?.prepare() || null;
    } catch (error) { outTa.value = error.message; statusOut.textContent = error.message; outTa.classList.add("error"); return; }
    const seq = ++runSeq;
    statusOut.textContent = L("运算中...", "Running...");
    warnBox.replaceChildren();
    artifactsHost.replaceChildren();

    const opts = {
      dir: currentDir,
      input: preparedPuzzle ? preparedPuzzle.text : inTa.value,
      rawBytes: currentFileBytes,
      fileName: currentFileName,
      fileMime: currentFileMime,
      params: preparedPuzzle ? { ...paramValues, ...preparedPuzzle.params } : { ...paramValues },
      fields: preparedPuzzle ? null : collectFields(),
      inputView: inViewSel.value,
      inputCharset: inCharsetSel.value,
      outputView: outViewSel.value,
      outputCharset: outCharsetSel.value,
      keepBom: keepBomChk.checked,
      bitOrder: bitOrderSel.value,
    };

    let res;
    const ciEntry = engine.customImpl?.getCustomImpl?.(op.id);
    const customActive = Boolean(ciEntry && ciEntry.enabled && ciEntry.code && ciEntry.code.trim());
    const randCfgNow = engine.rand?.getRandConfig?.();
    const randNonSystem = Boolean(randCfgNow && (randCfgNow.mode !== "system" || randCfgNow.mouseOn));
    const useWorker = Boolean(spec.isExplicitRun && !spec.requiresBridge && !spec.scope && !currentFileBytes && !opts.fields && !customActive && !randNonSystem);
    if (useWorker) {
      cancelBtn.hidden = false;
      try {
        const w = await engine.runOpOffThread(op.id, currentDir, opts.input, opts.params);
        res = {
          ok: true,
          opId: op.id,
          dir: currentDir,
          text: typeof w === "string" ? w : (w?.text ?? JSON.stringify(w)),
          files: [],
          elapsedMs: 0,
          warnings: [],
          error: null,
        };
      } catch (e) {
        // Fallback to direct engine.executeOp if worker rejects non-cloneable op
        res = await engine.executeOp(op.id, opts);
      } finally {
        cancelBtn.hidden = true;
      }
    } else {
      res = await engine.executeOp(op.id, opts);
    }

    if (seq !== runSeq || !outTa.isConnected) return;
    lastResult = res;

    if (!res.ok) {
      fullOutputText = "";
      outTa.value = "";
      statusOut.textContent = L(`错误 (${res.elapsedMs} ms)：${res.error}`, `Error (${res.elapsedMs} ms): ${res.error}`);
      // Format recovery suggestions
      const sugg = [];
      if (/hex|偶数|invalid/i.test(res.error || "")) {
        sugg.push(el("button", { type: "button", onclick: () => { inTa.value = inTa.value.replace(/\s+/g, ""); runOp(); } }, L("一键去除空白后重试", "Strip Whitespace & Retry")));
      }
      if (/base64|padding/i.test(res.error || "")) {
        sugg.push(el("button", { type: "button", onclick: () => {
          const s = inTa.value.trim().replace(/-/g, "+").replace(/_/g, "/");
          inTa.value = s + "=".repeat((4 - (s.length % 4)) % 4);
          runOp();
        } }, L("一键补齐 Base64 填充并重试", "Fix Base64 Padding & Retry")));
      }
      if (sugg.length) warnBox.append(el("div", { class: "min-row" }, el("strong", null, L("格式修复建议：", "Quick Fix: ")), ...sugg));
      if (!res.text && !res.files?.length) return;
    }

    fullOutputText = res.text || "";
    if (fullOutputText.length > OVERSIZED_PREVIEW_CHARS) {
      outTa.value = fullOutputText.slice(0, OVERSIZED_PREVIEW_CHARS) + `\n\n... [Truncated preview; total ${fullOutputText.length} chars — click Copy or Download for exact full bytes]`;
    } else {
      outTa.value = fullOutputText;
    }

    if (res.ok) statusOut.textContent = L(
      `成功 (${res.elapsedMs} ms) · ${[...fullOutputText].length} 字符 · ${res.files?.length || 0} 个产物`,
      `OK (${res.elapsedMs} ms) · ${[...fullOutputText].length} chars · ${res.files?.length || 0} file(s)`,
    );

    if (res.warnings?.length) {
      warnBox.append(el("p", null, el("small", null, L("提示：", "Notice: ") + res.warnings.join("；"))));
    }

    // Base64 non-zero padding stego hint (1:1 parity with Normal UI)
    if (op.id === "base64" && currentDir === "decode" && inTa.value && inTa.value.length >= 4) {
      const snapInput = inTa.value;
      engine.views.special.loadBase().then((mod) => {
        if (!warnBox.isConnected || seq !== runSeq) return;
        if (typeof mod.detectBase64StegoBits !== "function") return;
        const info = mod.detectBase64StegoBits(snapInput);
        if (!info || !info.hasStego) return;
        const preview = info.decodedPreview ? `「${info.decodedPreview.slice(0, 64)}」` : "(binary bits)";
        warnBox.append(
          el("div", { class: "min-row" },
            el("strong", null, L(
              `检测到 ${info.linesWithHidden} 行非零填充位（共 ${info.bitCount} bit），疑似 Base64 隐写：${preview}`,
              `Detected ${info.linesWithHidden} line(s) with non-zero padding bits (${info.bitCount} bits) — possible Base64 stego: ${preview}`,
            )),
            el("button", {
              type: "button",
              onclick: () => navigate(`#/op/base64steg?input=${encodeURIComponent(snapInput)}`),
            }, L("一键送入 Base64 隐写提取", "Extract in Base64 Stego")),
          ),
        );
      }).catch(() => {});
    }

    // Multi-file artifacts & image previews (with click-to-zoom)
    if (res.files && res.files.length) {
      const box = el("fieldset", null, el("legend", null, L(`二进制 / 媒体产物（${res.files.length}）`, `Artifacts (${res.files.length})`)));
      for (const f of res.files) {
        box.append(
          el("div", { class: "min-row" },
            el("code", null, `${f.name} (${f.mime}, ${formatBytes(f.size)})`),
            el("button", { type: "button", onclick: () => downloadBytes(f.bytes, f.name, f.mime) }, L("下载", "Download")),
          ),
        );
        if (f.mime && f.mime.startsWith("image/") && f.bytes.length <= engine.io.IMAGE_PREVIEW_MAX_BYTES) {
          const blobUrl = URL.createObjectURL(new Blob([f.bytes], { type: f.mime }));
          box.append(
            el("img", {
              src: blobUrl,
              alt: f.name,
              class: "min-preview-img",
              style: { cursor: "pointer" },
              onclick: () => openModal(f.name, (b) => b.append(el("img", { src: blobUrl, alt: f.name, style: { maxWidth: "100%" } }))),
            }),
          );
        }
      }
      artifactsHost.append(box);
    }

    // Data URL image previews in text output
    if (res.mediaPlan && res.mediaPlan.length) {
      for (const m of res.mediaPlan.slice(0, 4)) {
        if (m.dataUrl) {
          artifactsHost.append(el("img", { src: m.dataUrl, alt: "preview", class: "min-preview-img" }));
        }
      }
    }
  }

  // Complete applyEduExample (sets dir + params + inputHex + fields + runs!)
  const applyEduExample = (ex) => {
    const run = ex.run || {};
    if (run.dir && spec.directions.some((d) => d.direction === run.dir)) {
      currentDir = run.dir;
    } else if (ex.dir && spec.directions.some((d) => d.direction === ex.dir)) {
      currentDir = ex.dir;
    }
    if (run.params && typeof run.params === "object") {
      Object.assign(paramValues, run.params);
    } else if (ex.param && typeof ex.param === "object") {
      Object.assign(paramValues, ex.param);
    }
    if (run.fields && typeof run.fields === "object") {
      for (const [k, v] of Object.entries(run.fields)) {
        const ta = fieldsMap.get(k);
        if (ta) setFieldValue(ta, v);
      }
    }
    if (run.inputHex) {
      currentFileBytes = engine.io.hexToBytes(run.inputHex);
      currentFileName = "example.bin";
      inTa.value = run.inputHex;
    } else if (run.input != null) {
      currentFileBytes = null;
      currentFileName = "";
      inTa.value = String(run.input);
    } else if (ex.in != null) {
      currentFileBytes = null;
      currentFileName = "";
      inTa.value = String(ex.in);
    }
    if (fieldsMap.size && !run.fields && typeof op.inputToFields === "function") {
      const converted = op.inputToFields(inTa.value, paramValues);
      for (const [key, area] of fieldsMap) setFieldValue(area, converted[key] ?? '');
      if (spec.fieldsMode === "slots") inTa.value = "";
    }
    renderDirControls();
    refreshParams();
    syncPrimaryLabel();
    updateInCount();
    persistDraft();
    workbench.scrollIntoView({ behavior: "smooth", block: "start" });
    runOp();
  };

  renderDirControls();
  refreshParams();
  updateInCount();

  // Ctrl+Enter executes current op
  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && host.isConnected) {
      e.preventDefault();
      runOp();
    }
  };
  workbench.addEventListener("keydown", onKey);

  host.replaceChildren(
    ...[
      header,
      spec.desc ? el("p", null, spec.desc) : null,
      familyBar,
      workbench,
      csvHost,
      eduHost,
    ].filter(Boolean),
  );

  renderEduCard(eduHost, op.id, applyEduExample);

  if (qIn && spec.autoRun && !spec.isExplicitRun && !spec.isLazyRun) {
    runOp();
  }
}

/* ============ Reference-Only Static Table View (MT824 ruling) ============ */
async function renderReferenceOnlyView(host, op, spec) {
  const out = await engine.executeOp(op.id, { dir: "run", input: "" });
  host.replaceChildren(
    el("h1", null, spec.name),
    el("p", null, spec.desc || L("静态参考对照表（无输入输出、不参与自动解码或配方链）。", "Static reference table (read-only).")),
    el("pre", null, el("code", null, out.ok ? out.text : out.error)),
  );
  const referenceEducation = el("div", { class: "reference-education" });
  host.append(referenceEducation);
  await renderEduCard(referenceEducation, op.id);
}

/* ============ Virtual Op: cryptoTryAll ============ */
async function renderCryptoTryAllView(host, query) {
  const inTa = el("textarea", {
    rows: "6",
    spellcheck: "false",
    placeholder: L("输入待试解的密文 / 编码文本...", "Enter ciphertext / encoded text..."),
    value: query?.get("input") || "",
  });
  const keyInp = el("input", { type: "text", placeholder: L("可选密钥", "Optional key") });
  const statusOut = el("output", null, L("就绪", "Ready"));
  const outHost = el("div");

  const run = async () => {
    statusOut.textContent = L("正在并发试解全部常用密码与编码...", "Trying all common ciphers & codecs...");
    try {
      const mod = await engine.views.special.loadCryptoTryAll();
      const res = await mod.cryptoTryAll(inTa.value, { key: keyInp.value.trim() || undefined });
      const items = Array.isArray(res) ? res : (res?.results || res?.hits || []);
      statusOut.textContent = L(`完成 · 共产出 ${items.length} 条结果`, `Done · ${items.length} result(s)`);
      outHost.replaceChildren(
        el("div", { class: "min-table-wrap" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, L("算法", "Op")), el("th", null, L("输出", "Output")), el("th", null, L("操作", "Action")))),
            el("tbody", null,
              ...items.slice(0, 120).map((r) => {
                const txt = String(r.output ?? r.text ?? r.result ?? "");
                const btn = el("button", { type: "button", onclick: () => copyText(txt, btn) }, L("复制", "Copy"));
                return el("tr", null,
                  el("td", null, r.name || r.op || r.id || ""),
                  el("td", null, el("code", null, txt.slice(0, 300))),
                  el("td", null, btn),
                );
              }),
            ),
          ),
        ),
      );
    } catch (e) {
      statusOut.textContent = L("执行失败：", "Failed: ") + (e?.message || e);
    }
  };

  host.replaceChildren(
    el("h1", null, L("尝试所有密码（Crypto Try All）", "Crypto Try All")),
    inTa,
    el("div", { class: "min-row" },
      keyInp,
      el("button", { type: "button", onclick: run }, L("▶ 一键尝试所有", "▶ Try All")),
    ),
    el("p", null, statusOut),
    outHost,
  );
  if (inTa.value) run();
}
