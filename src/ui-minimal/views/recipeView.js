/*
 * src/ui-minimal/views/recipeView.js — 1:1 parity Recipe Chain (#/recipe)
 * Includes:
 * - Linear op steps + Control Flow nodes (Register, Label, Jump, Conditional Jump, Fork, Merge, Subsection)
 * - Undo/Redo via historyStack
 * - Breakpoints & Step-by-Step Debugger via recipeStep
 * - Official PRESETS, Named Save/Load, Auto-Draft, Compressed Share URL (?r=), JSON Import/Export
 * - Auto-run vs Manual Bake toggle, File/Image outputs
 * - Bidirectional Flow ↔ Node View toggle (shares graph with #/nodes via flowBridge!)
 * - Sidebar/Search quick-add (`+`) hook via appState.recipeQuickAdd
 */
import {
  engine,
  el,
  L,
  formatBytes,
  copyText,
  downloadBytes,
  downloadText,
  isNodeViewEnabled,
  appState,
  navigate,
  operationVisible,
} from "../lib/ctx.js";
import { renderNodeGraphView } from "./nodeGraphView.js";

export async function renderRecipeView(host, query) {
  const [recipeMod, presetsMod, stepMod, storeMod, histMod] = await Promise.all([
    engine.views.recipe.loadEngine(),
    engine.views.recipe.loadPresets(),
    engine.views.recipe.loadStep(),
    engine.views.recipe.loadStore(),
    engine.views.recipe.loadHistoryStack(),
  ]);

  let viewMode = query?.get("mode") === "nodes" ? "nodes" : "flow";
  const state = {
    input: "",
    inputKind: "text",
    file: null,
    fileMeta: null,
    autoRunMode: "manual",
    nodes: [],
  };

  // Load from ?r= share code or saved draft
  const shareCode = storeMod.shareCodeFromHash(location.hash);
  if (shareCode) {
    try {
      const decoded = await storeMod.decodeShare(shareCode);
      state.input = decoded.input || "";
      state.nodes = Array.isArray(decoded.nodes) ? decoded.nodes : [];
      state.autoRunMode = decoded.autoRunMode || "manual";
    } catch { /* ignore invalid share */ }
  } else {
    const draft = storeMod.loadDraft();
    if (draft) {
      state.input = draft.input || "";
      state.nodes = Array.isArray(draft.nodes) ? draft.nodes : [];
      state.autoRunMode = draft.autoRunMode || "manual";
    }
  }

  const history = histMod.createHistory({ capacity: 50 });
  history.push(JSON.stringify(state.nodes));
  const pushHist = () => {
    history.push(JSON.stringify(state.nodes));
    storeMod.saveDraft(storeMod.serializeRecipe(state));
  };

  const modeBar = el("div", { class: "min-row" });
  const contentHost = el("div");

  const renderModeBar = () => {
    modeBar.replaceChildren(
      ...[
        el("h1", { style: { margin: "0" } }, L("配方链 · 多步自动化流水线", "Recipe Chain · Multi-Step Pipeline")),
        isNodeViewEnabled()
          ? el("div", { class: "min-tabs" },
              el("button", {
                type: "button",
                "aria-selected": String(viewMode === "flow"),
                onclick: () => { viewMode = "flow"; renderModeBar(); renderActiveMode(); },
              }, L("流式配方视图", "Flow View")),
              el("button", {
                type: "button",
                "aria-selected": String(viewMode === "nodes"),
                onclick: () => { viewMode = "nodes"; renderModeBar(); renderActiveMode(); },
              }, L("节点图视图", "Node Graph View")),
              el("a", { href: "#/nodes" }, L("独立节点视图 (#/nodes)", "Standalone Nodes (#/nodes)")),
            )
          : null,
      ].filter(Boolean),
    );
  };

  let stepCursor = -1;
  let lastFiles = [];
  let pausedState = null;
  let nodeSeq = 0;

  const ensureNodeIds = () => {
    const used = new Set();
    for (const n of state.nodes) {
      if (!n.id || used.has(n.id)) {
        let candidate = `n_${++nodeSeq}`;
        while (used.has(candidate)) candidate = `n_${++nodeSeq}`;
        n.id = candidate;
      }
      used.add(n.id);
    }
  };
  ensureNodeIds();

  const buildLinearGraph = (nodesSlice) => {
    ensureNodeIds();
    const list = nodesSlice.map((n) => ({
      ...n,
      params: { ...(n.params || {}) },
    }));
    const edges = [];
    for (let i = 0; i < list.length - 1; i++) {
      edges.push({ from: list[i].id, to: list[i + 1].id });
    }
    return { nodes: list, edges };
  };

  const renderFlowMode = () => {
    const inTa = el("textarea", {
      rows: "5",
      spellcheck: "false",
      placeholder: L("配方初始输入文本（或点击下方选文件）...", "Initial recipe input..."),
      value: state.input,
      oninput: () => {
        state.input = inTa.value;
        storeMod.saveDraft(storeMod.serializeRecipe(state));
        if (state.autoRunMode === "auto") runAll();
      },
    });
    const outTa = el("textarea", { rows: "7", readOnly: true, spellcheck: "false" });
    const statusOut = el("output", null, L("就绪", "Ready"));
    const traceHost = el("div", { class: "min-table-wrap" });
    const filesHost = el("div");
    const stepsHost = el("div");
    const fileInp = el("input", { type: "file" });
    fileInp.addEventListener("change", async () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      state.file = new Uint8Array(await f.arrayBuffer());
      state.fileMeta = { name: f.name, size: f.size, mime: f.type };
      state.inputKind = "file";
      statusOut.textContent = L(`已载入文件：${f.name} (${formatBytes(f.size)})`, `Loaded file: ${f.name}`);
      if (state.autoRunMode === "auto") runAll();
    });

    // Op selector & Control Flow node selector
    const opSearch = el("input", { type: "search", placeholder: L("搜索要添加的算法（或在左侧菜单点 +）...", "Search op to add...") });
    const opSel = el("select");
    const fillOpSel = (q = "") => {
      const hits = engine.searchOps(q, { limit: 0 }).filter((h) => !h.referenceOnly && operationVisible(h.op)).slice(0, 80);
      opSel.replaceChildren(...hits.map((h) => el("option", { value: h.id }, `${h.displayLabel || h.name} (${h.id})`)));
    };
    fillOpSel("");
    opSearch.addEventListener("input", () => fillOpSel(opSearch.value));

    const ctrlTypes = recipeMod.CONTROL_TYPES || ["register", "conditionalJump", "label", "jump", "return", "fork", "merge", "subsection"];
    const ctrlLabels = recipeMod.CONTROL_LABELS || {};
    const ctrlSel = el("select", null,
      ...ctrlTypes.map((ct) => el("option", { value: ct }, `${ctrlLabels[ct] || ct} (${ct})`)),
    );

    const addOpStep = (opId) => {
      const op = engine.getOp(opId);
      if (!op || op.referenceOnly) return;
      const spec = engine.getOpViewSpec(op);
      state.nodes.push({
        id: `n_${++nodeSeq}`,
        opId: op.id,
        dir: spec.directions.some((d) => d.direction === "decode") ? "decode" : spec.defaultDir,
        params: { ...spec.defaultParams },
        disabled: false,
        breakpoint: false,
      });
      pausedState = null;
      pushHist();
      renderSteps();
      if (state.autoRunMode === "auto") runAll();
    };

    appState.recipeQuickAdd = addOpStep;
    appState.navRefresh();

    // Drag-and-drop op from sidebar / search onto stepsHost
    stepsHost.addEventListener("dragover", (e) => { e.preventDefault(); });
    stepsHost.addEventListener("drop", (e) => {
      const droppedOp = e.dataTransfer?.getData("text/ebctf-op");
      if (droppedOp && engine.getOp(droppedOp)) {
        e.preventDefault();
        addOpStep(droppedOp);
      }
    });

    const defaultParamsForControl = (ct) => {
      if (ct === "fork") return { splitMode: "line", splitter: "\\n", mergeDelimiter: "\\n", removeEmpty: false, ignoreErrors: false };
      if (ct === "merge") return { join: "\\n" };
      if (ct === "label") return { name: "L1" };
      if (ct === "jump") return { label: "L1" };
      if (ct === "conditionalJump") return { label: "L1", matchType: "contains", pattern: "", invert: false };
      if (ct === "register") return { regex: "(.*)", flags: "" };
      if (ct === "subsection") return { title: "Section" };
      return {};
    };

    const addControlStep = () => {
      const ct = ctrlSel.value;
      state.nodes.push({
        id: `n_${++nodeSeq}`,
        kind: "control",
        control: ct,
        params: defaultParamsForControl(ct),
        disabled: false,
        breakpoint: false,
      });
      pausedState = null;
      pushHist();
      renderSteps();
    };

    const renderSteps = () => {
      ensureNodeIds();
      stepsHost.replaceChildren();
      if (!state.nodes.length) {
        stepsHost.append(el("p", null, L("配方暂无步骤。可在上方添加算子/控制流节点、选择预设模板，或在左侧菜单点击「+」/ 拖入算法。", "No steps yet. Add an op/control node, pick a preset, click '+' or drag from sidebar.")));
        return;
      }
      state.nodes.forEach((n, idx) => {
        const isCtrl = n.kind === "control";
        const op = !isCtrl ? engine.getOp(n.opId) : null;
        const spec = op ? engine.getOpViewSpec(op, n.params) : null;
        const title = isCtrl
          ? `[Control] ${ctrlLabels[n.control] || n.control}`
          : `${op ? engine.opName(op) : n.opId} (${n.opId})`;

        const box = el("fieldset", {
          style: idx === stepCursor || (pausedState && pausedState.resumeAt === idx) ? { borderWidth: "2px" } : null,
        },
          el("legend", null, `#${idx + 1} ${title}${n.disabled ? " [OFF]" : ""}${n.breakpoint ? " [BP]" : ""}`),
        );

        const bar = el("div", { class: "min-row" });
        if (!isCtrl && spec && spec.directions.length > 1) {
          const dSel = el("select", {
            onchange: () => { n.dir = dSel.value; pushHist(); if (state.autoRunMode === "auto") runAll(); },
          }, ...spec.directions.map((d) => el("option", { value: d.direction, selected: n.dir === d.direction }, d.label)));
          bar.append(el("label", null, L("方向：", "Dir: "), dSel));
        }

        bar.append(
          el("label", null,
            el("input", { type: "checkbox", checked: !n.disabled, onchange: (e) => { n.disabled = !e.target.checked; pushHist(); renderSteps(); } }),
            " ", L("启用", "On"),
          ),
          el("label", null,
            el("input", { type: "checkbox", checked: Boolean(n.breakpoint), onchange: (e) => { n.breakpoint = e.target.checked; pushHist(); renderSteps(); } }),
            " ", L("断点", "BP"),
          ),
          el("button", { type: "button", disabled: idx === 0, onclick: () => { const t = state.nodes[idx - 1]; state.nodes[idx - 1] = n; state.nodes[idx] = t; pushHist(); renderSteps(); } }, "↑"),
          el("button", { type: "button", disabled: idx === state.nodes.length - 1, onclick: () => { const t = state.nodes[idx + 1]; state.nodes[idx + 1] = n; state.nodes[idx] = t; pushHist(); renderSteps(); } }, "↓"),
          el("button", { type: "button", onclick: () => { state.nodes.splice(idx, 1); pausedState = null; pushHist(); renderSteps(); } }, L("删除", "Remove")),
        );
        box.append(bar);

        // Complete inline params for all visible parameters
        const pRow = el("div", { class: "min-row" });
        const paramKeys = isCtrl
          ? Object.keys(n.params || {})
          : (spec?.params || []).filter((p) => !p.uiHidden && !p.hiddenByIoView).map((p) => p.key);
        for (const pk of paramKeys) {
          const pMeta = !isCtrl ? (spec?.params || []).find((p) => p.key === pk) : null;
          let inp;
          if (pMeta?.type === "bool" || pMeta?.type === "checkbox" || (isCtrl && typeof n.params?.[pk] === "boolean")) {
            inp = el("input", {
              type: "checkbox",
              checked: Boolean(n.params?.[pk]),
              onchange: (e) => { n.params[pk] = e.target.checked; pushHist(); },
            });
          } else if (pMeta?.options) {
            inp = el("select", {
              onchange: (e) => {
                const match = pMeta.options.find((o) => String(o.value) === e.target.value);
                n.params[pk] = match ? match.value : e.target.value;
                pushHist();
                renderSteps();
              },
            }, ...pMeta.options.map((o) => el("option", { value: String(o.value), selected: String(n.params?.[pk]) === String(o.value) }, o.label)));
          } else if (isCtrl && pk === "splitMode") {
            inp = el("select", {
              onchange: (e) => { n.params[pk] = e.target.value; pushHist(); },
            }, ...["line", "literal", "regex"].map((m) => el("option", { value: m, selected: n.params?.[pk] === m }, m)));
          } else if (isCtrl && pk === "matchType") {
            inp = el("select", {
              onchange: (e) => { n.params[pk] = e.target.value; pushHist(); },
            }, ...["contains", "regex", "equals", "notEquals", "startsWith", "endsWith", "always"].map((m) => el("option", { value: m, selected: n.params?.[pk] === m }, m)));
          } else {
            inp = el("input", {
              type: pMeta?.sensitive ? "password" : (pMeta?.type === "number" ? "number" : "text"),
              value: String(n.params?.[pk] ?? ""),
              placeholder: pk,
              onchange: (e) => {
                n.params[pk] = pMeta?.type === "number" && e.target.value !== "" ? Number(e.target.value) : e.target.value;
                pushHist();
              },
            });
          }
          pRow.append(el("label", null, `${pMeta?.resolvedLabel || pk}: `, inp));
        }
        if (paramKeys.length) box.append(pRow);
        stepsHost.append(box);
      });
    };

    const continueBtn = el("button", {
      type: "button",
      hidden: true,
      onclick: () => runAll(null, { resume: true }),
    }, L("▶ 从断点继续", "▶ Continue"));

    async function runAll(stopAtIndex = null, { resume = false } = {}) {
      statusOut.textContent = L("正在执行配方链...", "Running recipe...");
      if (!resume) {
        traceHost.replaceChildren();
        filesHost.replaceChildren();
        pausedState = null;
      }
      continueBtn.hidden = true;
      try {
        for (const n of state.nodes) {
          if (n.kind !== "control" && n.opId) await engine.ensureOp(n.opId);
        }
        const activeSlice = stopAtIndex != null ? state.nodes.slice(0, stopAtIndex + 1) : state.nodes;
        const graph = buildLinearGraph(activeSlice);
        const startAt = resume && pausedState ? pausedState.resumeAt : 0;
        let resumedOnce = false;

        // Unified canonical graph execution via executeRecipeSteps ({ nodes, edges }) + breakpoints
        const res = await recipeMod.executeRecipeSteps(graph, state.file || state.input, {
          startAt,
          endAt: graph.nodes.length - 1,
          ...(resume && pausedState ? {
            seedOutputs: pausedState.outputs,
            registers: pausedState.registers,
            seedFlow: pausedState.flow,
          } : {}),
          shouldBreakBefore: (pos, node) => {
            if (stopAtIndex != null) return false;
            if (resume && !resumedOnce && pos === startAt) {
              resumedOnce = true;
              return false;
            }
            return Boolean(node?.breakpoint);
          },
        });

        const term = res.terminal;
        const finalOut = typeof term === "string"
          ? term
          : (term && typeof term === "object" && typeof term.text === "string"
              ? term.text
              : (term == null ? "" : JSON.stringify(term, null, 2)));
        outTa.value = finalOut;

        // Extract downloadable binary artifacts from terminal result
        lastFiles = [];
        if (term && typeof term === "object" && Array.isArray(term.files)) {
          lastFiles = term.files.filter((f) => f && f.bytes);
        }

        if (res.reason === "breakpoint" && res.resumeAt != null && res.resumeAt >= 0) {
          pausedState = {
            resumeAt: res.resumeAt,
            outputs: res.outputs,
            registers: res.registers || [],
            flow: res.flow ?? null,
          };
          continueBtn.hidden = false;
          statusOut.textContent = L(
            `命中断点：已停在第 ${res.resumeAt + 1} 步之前（已执行 ${res.steps.length} 步）`,
            `Paused at breakpoint before step #${res.resumeAt + 1} (${res.steps.length} executed)`,
          );
          renderSteps();
        } else if (res.ok) {
          pausedState = null;
          statusOut.textContent = L(`完成 · 共执行 ${res.steps.length} 步 (${res.elapsedMs} ms)`, `OK · ${res.steps.length} step(s) (${res.elapsedMs} ms)`);
        } else {
          pausedState = null;
          statusOut.textContent = L(
            `第 ${(res.errorIndex ?? 0) + 1} 步失败 [${res.reason}]：${res.error || ""}`,
            `Failed at step ${(res.errorIndex ?? 0) + 1} [${res.reason}]: ${res.error || ""}`,
          );
        }

        traceHost.replaceChildren(
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("节点 / 步骤", "Node / Step")), el("th", null, L("耗时", "Time")), el("th", null, L("中间输出", "Output")))),
            el("tbody", null,
              ...(res.steps || []).map((s, i) => el("tr", null,
                el("td", null, String(i + 1)),
                el("td", null, `${s.name || s.opId || s.control || s.nodeId}${s.dir ? ` (${s.dir})` : ""}${s.skipped ? " [SKIP]" : ""}`),
                el("td", null, s.elapsedMs != null ? `${s.elapsedMs} ms` : "-"),
                el("td", null, el("code", null, String(s.error || s.text || s.output || "").slice(0, 240))),
              )),
            ),
          ),
        );
        filesHost.replaceChildren();
        if (lastFiles.length) {
          for (const f of lastFiles) {
            const bytes = f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
            filesHost.append(
              el("div", { class: "min-row" },
                el("code", null, `${f.name} (${formatBytes(bytes.length)})`),
                el("button", { type: "button", onclick: () => downloadBytes(bytes, f.name, f.mime || "application/octet-stream") }, L("下载产物", "Download")),
              ),
            );
          }
        }
      } catch (e) {
        statusOut.textContent = L("执行失败：", "Failed: ") + (e?.message || e);
      }
    }

    // Presets & Saved Recipes
    const presets = presetsMod.PRESETS || recipeMod.SAMPLE_RECIPES || [];
    const presetSel = el("select", null,
      el("option", { value: "" }, L("载入官方预设配方...", "Load Official Preset...")),
      ...presets.map((p, i) => el("option", { value: String(i) }, p.name || p.title || `Preset ${i + 1}`)),
    );
    presetSel.addEventListener("change", () => {
      const p = presets[Number(presetSel.value)];
      if (!p) return;
      state.nodes = JSON.parse(JSON.stringify(p.nodes || p.steps || []));
      if (p.input) { state.input = p.input; inTa.value = p.input; }
      pushHist();
      renderSteps();
      presetSel.value = "";
    });

    const savedNameInp = el("input", { type: "text", placeholder: L("配方名称...", "Recipe name...") });
    const savedHost = el("div", { class: "min-row" });
    const renderSaved = () => {
      const list = storeMod.listSavedRecipes();
      savedHost.replaceChildren(
        ...list.map((item) => el("span", { class: "min-row" },
          el("button", {
            type: "button",
            onclick: () => {
              state.nodes = JSON.parse(JSON.stringify(item.data.nodes || []));
              if (item.data.input != null) { state.input = item.data.input; inTa.value = item.data.input; }
              pushHist();
              renderSteps();
            },
          }, item.name),
          el("button", { type: "button", onclick: () => { storeMod.deleteNamedRecipe(item.name); renderSaved(); } }, "×"),
        )),
      );
    };

    const importJsonInp = el("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
    importJsonInp.addEventListener("change", async () => {
      const f = importJsonInp.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        state.nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
        if (parsed.input != null) { state.input = parsed.input; inTa.value = parsed.input; }
        pushHist();
        renderSteps();
        statusOut.textContent = L("已导入 JSON 配方 ✓", "Imported JSON recipe ✓");
      } catch (e) {
        statusOut.textContent = L("导入失败：", "Import failed: ") + (e?.message || e);
      }
      importJsonInp.value = "";
    });

    const autoChk = el("input", {
      type: "checkbox",
      checked: state.autoRunMode === "auto",
      onchange: () => {
        state.autoRunMode = autoChk.checked ? "auto" : "manual";
        storeMod.saveDraft(storeMod.serializeRecipe(state));
      },
    });

    renderSteps();
    renderSaved();

    contentHost.replaceChildren(
      el("div", { class: "min-row" },
        presetSel,
        el("button", {
          type: "button",
          onclick: () => {
            const prev = history.undo();
            if (prev?.ok && prev.state != null) { state.nodes = JSON.parse(prev.state); renderSteps(); }
          },
        }, L("撤销", "Undo")),
        el("button", {
          type: "button",
          onclick: () => {
            const next = history.redo();
            if (next?.ok && next.state != null) { state.nodes = JSON.parse(next.state); renderSteps(); }
          },
        }, L("重做", "Redo")),
        el("button", {
          type: "button",
          onclick: async () => {
            try {
              const data = storeMod.serializeRecipe(state, { includeInput: false });
              const { code } = await storeMod.encodeShare(data, { includeInput: false });
              const url = storeMod.buildShareUrl(code);
              await copyText(url);
              statusOut.textContent = L("已复制脱敏分享链接 ✓", "Copied sanitized share URL ✓");
            } catch (e) {
              statusOut.textContent = String(e?.message || e);
            }
          },
        }, L("复制分享链接", "Copy Share URL")),
        el("button", {
          type: "button",
          onclick: () => {
            const data = storeMod.serializeRecipe(state);
            downloadText(JSON.stringify(data, null, 2), "ebcrypto-recipe.json", "application/json");
          },
        }, L("导出 JSON", "Export JSON")),
        el("button", { type: "button", onclick: () => importJsonInp.click() }, L("导入 JSON", "Import JSON")),
        importJsonInp,
      ),
      el("div", { class: "min-row" },
        savedNameInp,
        el("button", {
          type: "button",
          onclick: () => {
            if (!savedNameInp.value.trim()) return;
            storeMod.saveNamedRecipe(savedNameInp.value.trim(), storeMod.serializeRecipe(state));
            savedNameInp.value = "";
            renderSaved();
          },
        }, L("保存命名配方", "Save Named")),
        savedHost,
      ),
      el("fieldset", null,
        el("legend", null, L("添加步骤（支持算法与控制流节点）", "Add Step (Ops & Control Flow)")),
        el("div", { class: "min-row" },
          opSearch,
          opSel,
          el("button", { type: "button", onclick: () => addOpStep(opSel.value) }, L("+ 添加算法步骤", "+ Add Op")),
        ),
        el("div", { class: "min-row" },
          ctrlSel,
          el("button", { type: "button", onclick: addControlStep }, L("+ 添加控制流节点", "+ Add Control Node")),
        ),
      ),
      stepsHost,
      el("div", { class: "min-io-grid" },
        el("fieldset", null,
          el("legend", null, L("初始输入", "Input")),
          inTa,
          el("div", { class: "min-row" },
            el("label", null, L("或选文件：", "Or file: "), fileInp),
          ),
        ),
        el("fieldset", null,
          el("legend", null, L("最终输出", "Output")),
          outTa,
          el("div", { class: "min-row" },
            el("button", { type: "button", onclick: () => runAll() }, L("▶ 运行全部步骤 (Bake)", "▶ Bake All")),
            continueBtn,
            el("button", {
              type: "button",
              onclick: () => {
                if (!state.nodes.length) return;
                stepCursor = (stepCursor + 1) % state.nodes.length;
                renderSteps();
                runAll(stepCursor);
              },
            }, L("单步调试", "Step Next")),
            el("label", null, autoChk, " ", L("自动执行", "Auto-run")),
            el("button", { type: "button", onclick: () => copyText(outTa.value) }, L("复制输出", "Copy")),
          ),
          el("p", null, statusOut),
          filesHost,
        ),
      ),
      traceHost,
    );
  };

  const renderActiveMode = () => {
    if (viewMode === "nodes") {
      renderNodeGraphView(contentHost, { initialFlowState: state, embedded: true });
    } else {
      renderFlowMode();
    }
  };

  host.replaceChildren(modeBar, contentHost);
  renderModeBar();
  renderActiveMode();
}
