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
      const hits = engine.searchOps(q, { limit: 80 }).filter((h) => !h.referenceOnly);
      opSel.replaceChildren(...hits.map((h) => el("option", { value: h.id }, `${h.displayLabel || h.name} (${h.id})`)));
    };
    fillOpSel("");
    opSearch.addEventListener("input", () => fillOpSel(opSearch.value));

    const ctrlTypes = recipeMod.CONTROL_TYPES || ["register", "label", "jump", "condJump", "fork", "merge", "subsection"];
    const ctrlLabels = recipeMod.CONTROL_LABELS || {};
    const ctrlSel = el("select", null,
      ...ctrlTypes.map((ct) => el("option", { value: ct }, `${ctrlLabels[ct] || ct} (${ct})`)),
    );

    const addOpStep = (opId) => {
      const op = engine.getOp(opId);
      if (!op || op.referenceOnly) return;
      const spec = engine.getOpViewSpec(op);
      state.nodes.push({
        opId: op.id,
        dir: spec.directions.some((d) => d.direction === "decode") ? "decode" : spec.defaultDir,
        params: { ...spec.defaultParams },
        disabled: false,
        breakpoint: false,
      });
      pushHist();
      renderSteps();
      if (state.autoRunMode === "auto") runAll();
    };

    appState.recipeQuickAdd = addOpStep;
    appState.navRefresh();

    const addControlStep = () => {
      const ct = ctrlSel.value;
      const defaultP = ct === "fork"
        ? { splitDelim: "\n", mergeDelim: "\n" }
        : ct === "jump" || ct === "condJump" || ct === "label"
          ? { label: "L1", maxJumps: 10, pattern: "" }
          : ct === "register"
            ? { pattern: "(.*)", index: 0 }
            : { pattern: "(.*)" };
      state.nodes.push({ kind: "control", control: ct, params: defaultP, disabled: false, breakpoint: false });
      pushHist();
      renderSteps();
    };

    const renderSteps = () => {
      stepsHost.replaceChildren();
      if (!state.nodes.length) {
        stepsHost.append(el("p", null, L("配方暂无步骤。可在上方添加算子/控制流节点、选择预设模板，或在左侧菜单点击「+」。", "No steps yet. Add an op/control node, pick a preset, or click '+' in sidebar.")));
        return;
      }
      state.nodes.forEach((n, idx) => {
        const isCtrl = n.kind === "control";
        const op = !isCtrl ? engine.getOp(n.opId) : null;
        const spec = op ? engine.getOpViewSpec(op) : null;
        const title = isCtrl
          ? `[Control] ${ctrlLabels[n.control] || n.control}`
          : `${op ? engine.opName(op) : n.opId} (${n.opId})`;

        const box = el("fieldset", {
          style: idx === stepCursor ? { borderWidth: "2px" } : null,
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
          el("button", { type: "button", onclick: () => { state.nodes.splice(idx, 1); pushHist(); renderSteps(); } }, L("删除", "Remove")),
        );
        box.append(bar);

        // Quick inline params
        const pRow = el("div", { class: "min-row" });
        const paramKeys = isCtrl ? Object.keys(n.params || {}) : (spec?.params || []).filter((p) => !p.uiHidden && !p.hiddenByIoView).slice(0, 6).map((p) => p.key);
        for (const pk of paramKeys) {
          const pMeta = !isCtrl ? (spec?.params || []).find((p) => p.key === pk) : null;
          const inp = pMeta?.options
            ? el("select", {
                onchange: (e) => { n.params[pk] = e.target.value; pushHist(); },
              }, ...pMeta.options.map((o) => el("option", { value: String(o.value), selected: String(n.params[pk]) === String(o.value) }, o.label)))
            : el("input", {
                type: pMeta?.sensitive ? "password" : "text",
                value: String(n.params?.[pk] ?? ""),
                placeholder: pk,
                onchange: (e) => { n.params[pk] = e.target.value; pushHist(); },
              });
          pRow.append(el("label", null, `${pMeta?.resolvedLabel || pk}: `, inp));
        }
        if (paramKeys.length) box.append(pRow);
        stepsHost.append(box);
      });
    };

    async function runAll(stopAtIndex = null) {
      statusOut.textContent = L("正在执行配方链...", "Running recipe...");
      traceHost.replaceChildren();
      filesHost.replaceChildren();
      try {
        // Ensure all ops loaded first
        for (const n of state.nodes) {
          if (n.kind !== "control" && n.opId) await engine.ensureOp(n.opId);
        }
        const hasControl = state.nodes.some((n) => n.kind === "control");
        const activeNodes = stopAtIndex != null ? state.nodes.slice(0, stopAtIndex + 1) : state.nodes;
        if (hasControl) {
          const res = await recipeMod.executeRecipeSteps(activeNodes, state.file || state.input, { rawBytes: state.file });
          const finalOut = typeof res === "string" ? res : (res?.output ?? res?.finalOutput ?? res?.text ?? JSON.stringify(res, null, 2));
          outTa.value = String(finalOut);
          statusOut.textContent = L("控制流配方执行完成 ✓", "Control-flow recipe done ✓");
        } else {
          // Stop at first enabled breakpoint when stepping
          const res = await engine.runRecipeSteps(
            activeNodes.map((n) => ({ opId: n.opId, dir: n.dir, params: n.params, enabled: !n.disabled })),
            state.input,
            { rawBytes: state.file, fileName: state.fileMeta?.name || "" },
          );
          outTa.value = res.finalOutput || "";
          lastFiles = res.finalFiles || [];
          statusOut.textContent = res.ok
            ? L(`完成 · ${res.steps.length} 步`, `OK · ${res.steps.length} step(s)`)
            : L(`第 ${res.failedAt + 1} 步失败：${res.error}`, `Failed at step ${res.failedAt + 1}: ${res.error}`);

          traceHost.replaceChildren(
            el("table", null,
              el("thead", null, el("tr", null, el("th", null, "#"), el("th", null, L("步骤", "Step")), el("th", null, L("耗时", "Time")), el("th", null, L("中间输出", "Output")))),
              el("tbody", null,
                ...res.steps.map((s) => el("tr", null,
                  el("td", null, String(s.index + 1)),
                  el("td", null, `${s.name || s.opId} (${s.dir || ""})${s.skipped ? " [SKIP]" : ""}`),
                  el("td", null, s.elapsedMs != null ? `${s.elapsedMs} ms` : "-"),
                  el("td", null, el("code", null, String(s.error || s.output || "").slice(0, 240))),
                )),
              ),
            ),
          );
          if (lastFiles.length) {
            for (const f of lastFiles) {
              filesHost.append(
                el("div", { class: "min-row" },
                  el("code", null, `${f.name} (${formatBytes(f.size)})`),
                  el("button", { type: "button", onclick: () => downloadBytes(f.bytes, f.name, f.mime) }, L("下载产物", "Download")),
                ),
              );
            }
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
