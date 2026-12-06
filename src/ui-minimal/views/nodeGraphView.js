/*
 * src/ui-minimal/views/nodeGraphView.js — Native HTML + inline SVG Node Graph Workbench (#/nodes).
 *
 * Powered 100% by headless engine.nodeview (src/nodeview/core/index.js + flowBridge.js +
 * workspaceStore.js + workerClient.js) with ZERO src/ui/* or src/nodeview/ui/* imports.
 */
import {
  engine,
  el,
  L,
  copyText,
  downloadText,
  appState,
} from "../lib/ctx.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export async function renderNodeGraphView(host, { initialFlowState = null, embedded = false } = {}) {
  host.replaceChildren(el("p", null, L("正在初始化无头节点图引擎...", "Initializing headless node graph engine...")));

  const [core, flowBridge, storeMod] = await Promise.all([
    engine.nodeview.loadGraphCore(),
    engine.nodeview.loadFlowBridge(),
    engine.nodeview.loadWorkspaceStore(),
  ]);

  core.configureRegistry({
    getOp: (id) => engine.getOp(id),
    listOps: () => engine.OPS,
    ensureOp: (id) => engine.ensureOp(id),
    defaultParams: (op) => engine.getOpViewSpec(op)?.defaultParams || {},
    inferIoMode: (op) => engine.getOpViewSpec(op)?.ioMode || "text",
  });

  const store = storeMod.createWorkspaceStore();
  let graph;
  if (initialFlowState && Array.isArray(initialFlowState.nodes) && initialFlowState.nodes.length) {
    try {
      const converted = flowBridge.flowToGraph(initialFlowState);
      graph = converted?.graph || core.emptyGraph();
    } catch {
      graph = core.emptyGraph();
    }
  } else {
    const saved = store.load?.();
    graph = saved?.graph || core.emptyGraph();
  }

  if (!graph.nodes || !graph.nodes.length) {
    await engine.ensureOp("base64");
    graph = core.addNode(graph, { opId: "@input", x: 40, y: 80, params: { kind: "text", value: "SGVsbG8gRUJDcnlwdG8h" } });
    const inId = graph.nodes[graph.nodes.length - 1].id;
    graph = core.addNode(graph, { opId: "base64", x: 300, y: 80, direction: "decode" });
    const b64Id = graph.nodes[graph.nodes.length - 1].id;
    graph = core.addNode(graph, { opId: "@output", x: 560, y: 80, params: { format: "text" } });
    const outId = graph.nodes[graph.nodes.length - 1].id;
    const c1 = core.connect(graph, { node: inId, port: "out" }, { node: b64Id, port: "in" });
    if (c1.ok) graph = c1.graph;
    const c2 = core.connect(graph, { node: b64Id, port: "out" }, { node: outId, port: "in" });
    if (c2.ok) graph = c2.graph;
  }

  let selectedNodeId = graph.nodes[0]?.id || null;
  let lastExecResult = null;
  const saveGraph = () => { try { store.save?.(graph); } catch { /* ignore */ } };

  const statusOut = el("output", null, L("就绪（纯原生无头节点图）", "Ready (Native Headless Node Graph)"));
  const stageHost = el("div", { class: "min-nv-stage" });
  const inspectorHost = el("aside");
  const outputHost = el("div");

  const opSearch = el("input", { type: "search", placeholder: L("搜索算子加入画布...", "Search op to add...") });
  const opSel = el("select");
  const refreshOpOptions = (q = "") => {
    const specialOpts = [
      el("option", { value: "@input" }, L("[@input] 输入节点", "[@input] Input Node")),
      el("option", { value: "@output" }, L("[@output] 输出节点", "[@output] Output Node")),
    ];
    const hits = engine.searchOps(q, { limit: 60 }).filter((h) => !h.referenceOnly);
    opSel.replaceChildren(...specialOpts, ...hits.map((h) => el("option", { value: h.id }, `${h.displayLabel || h.name} (${h.id})`)));
  };
  refreshOpOptions("");
  opSearch.addEventListener("input", () => refreshOpOptions(opSearch.value));

  const addNodeToCanvas = async (opId) => {
    if (!opId.startsWith("@")) await engine.ensureOp(opId);
    const count = graph.nodes.length;
    const params = opId === "@input" ? { kind: "text", value: "" } : opId === "@output" ? { format: "text" } : {};
    graph = core.addNode(graph, { opId, x: 40 + (count % 4) * 230, y: 60 + Math.floor(count / 4) * 140, params });
    selectedNodeId = graph.nodes[graph.nodes.length - 1].id;
    saveGraph();
    redrawAll();
  };

  appState.recipeQuickAdd = addNodeToCanvas;
  appState.navRefresh();

  const srcSel = el("select");
  const dstSel = el("select");
  const refreshNodeSelectors = () => {
    const opts = () => graph.nodes.map((n) => el("option", { value: n.id }, `${n.id}: ${n.opId}`));
    srcSel.replaceChildren(...opts());
    dstSel.replaceChildren(...opts());
  };

  function redrawStage() {
    refreshNodeSelectors();
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "min-nv-svg");
    const maxX = Math.max(820, ...graph.nodes.map((n) => (n.x || 0) + 230));
    const maxY = Math.max(380, ...graph.nodes.map((n) => (n.y || 0) + 130));
    svg.setAttribute("viewBox", `0 0 ${maxX} ${maxY}`);

    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

    for (const edge of graph.edges || []) {
      const from = nodeMap.get(edge.from?.node);
      const to = nodeMap.get(edge.to?.node);
      if (!from || !to) continue;
      const x1 = (from.x || 0) + 190;
      const y1 = (from.y || 0) + 38;
      const x2 = to.x || 0;
      const y2 = (to.y || 0) + 38;
      const path = document.createElementNS(SVG_NS, "path");
      const mx = (x1 + x2) / 2;
      path.setAttribute("d", `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "1.5");
      svg.append(path);
    }

    for (const n of graph.nodes) {
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("transform", `translate(${n.x || 0}, ${n.y || 0})`);
      g.style.cursor = "pointer";
      g.addEventListener("click", () => {
        selectedNodeId = n.id;
        redrawAll();
      });

      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("width", "190");
      rect.setAttribute("height", "76");
      rect.setAttribute("rx", "4");
      rect.setAttribute("fill", "Canvas");
      rect.setAttribute("stroke", "currentColor");
      rect.setAttribute("stroke-width", n.id === selectedNodeId ? "3" : "1");
      g.append(rect);

      const title = document.createElementNS(SVG_NS, "text");
      title.setAttribute("x", "10");
      title.setAttribute("y", "26");
      title.setAttribute("fill", "currentColor");
      title.setAttribute("font-size", "13");
      title.setAttribute("font-weight", "bold");
      const op = engine.getOp(n.opId);
      title.textContent = (op ? engine.opName(op) : n.opId).slice(0, 22);
      g.append(title);

      const sub = document.createElementNS(SVG_NS, "text");
      sub.setAttribute("x", "10");
      sub.setAttribute("y", "48");
      sub.setAttribute("fill", "currentColor");
      sub.setAttribute("font-size", "11");
      sub.textContent = `${n.id} · ${n.direction || "run"}`;
      g.append(sub);

      const rec = lastExecResult?.nodes?.get?.(n.id) || lastExecResult?.nodes?.[n.id];
      if (rec) {
        const stTxt = document.createElementNS(SVG_NS, "text");
        stTxt.setAttribute("x", "10");
        stTxt.setAttribute("y", "66");
        stTxt.setAttribute("fill", "currentColor");
        stTxt.setAttribute("font-size", "10");
        stTxt.textContent = rec.error ? `ERR: ${String(rec.error.message || rec.error).slice(0, 22)}` : `${rec.status || "ok"} ✓`;
        g.append(stTxt);
      }
      svg.append(g);
    }

    const edgeList = el("ul", null,
      ...(graph.edges || []).map((e) => el("li", null,
        el("code", null, `${e.from.node}.${e.from.port} → ${e.to.node}.${e.to.port}`),
        " ",
        el("button", {
          type: "button",
          onclick: () => {
            graph = core.removeEdge(graph, e.id);
            saveGraph();
            redrawAll();
          },
        }, L("断开", "Disconnect")),
      )),
    );

    stageHost.replaceChildren(svg, edgeList);
  }

  function redrawInspector() {
    const node = graph.nodes.find((n) => n.id === selectedNodeId);
    if (!node) {
      inspectorHost.replaceChildren(el("p", null, L("点击画布中的任意节点查看或编辑参数。", "Select a node to inspect.")));
      return;
    }
    const op = engine.getOp(node.opId);
    const spec = op ? engine.getOpViewSpec(op) : null;
    const fs = el("fieldset", null,
      el("legend", null, `${node.id} · ${op ? engine.opName(op) : node.opId}`),
    );

    const xInp = el("input", { type: "number", value: String(node.x || 0), style: { width: "5rem" }, onchange: () => { node.x = Number(xInp.value) || 0; saveGraph(); redrawStage(); } });
    const yInp = el("input", { type: "number", value: String(node.y || 0), style: { width: "5rem" }, onchange: () => { node.y = Number(yInp.value) || 0; saveGraph(); redrawStage(); } });
    fs.append(el("div", { class: "min-row" }, el("label", null, "X: ", xInp), el("label", null, "Y: ", yInp)));

    if (node.opId === "@input") {
      const ta = el("textarea", {
        rows: "5",
        spellcheck: "false",
        value: String(node.params?.value ?? ""),
        oninput: () => {
          node.params = { kind: "text", ...(node.params || {}), value: ta.value };
          saveGraph();
        },
      });
      fs.append(el("label", null, L("输入文本：", "Input Text: ")), ta);
    } else if (node.opId === "@output") {
      const fmtSel = el("select", {
        onchange: () => { node.params = { ...(node.params || {}), format: fmtSel.value }; saveGraph(); },
      }, ...["text", "hex", "base64", "download"].map((f) => el("option", { value: f, selected: (node.params?.format || "text") === f }, f)));
      fs.append(el("label", null, L("输出格式：", "Output Format: "), fmtSel));
    } else if (spec) {
      if (spec.directions.length > 1) {
        const dSel = el("select", {
          onchange: () => { node.direction = dSel.value; saveGraph(); redrawStage(); },
        }, ...spec.directions.map((d) => el("option", { value: d.direction, selected: (node.direction || spec.defaultDir) === d.direction }, d.label)));
        fs.append(el("label", null, L("方向：", "Dir: "), dSel));
      }
      for (const p of (spec.params || []).filter((x) => !x.uiHidden && !x.hiddenByIoView)) {
        const cur = node.params?.[p.key] ?? p.default ?? "";
        const ctrl = p.options
          ? el("select", {
              onchange: (e) => { node.params = { ...(node.params || {}), [p.key]: e.target.value }; saveGraph(); },
            }, ...p.options.map((o) => el("option", { value: String(o.value), selected: String(cur) === String(o.value) }, o.label)))
          : el("input", {
              type: p.sensitive ? "password" : "text",
              value: String(cur),
              onchange: (e) => { node.params = { ...(node.params || {}), [p.key]: e.target.value }; saveGraph(); },
            });
        fs.append(el("div", { class: "min-field" }, el("label", null, p.resolvedLabel || p.key), ctrl));
      }
    }

    fs.append(
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: () => {
            graph = core.removeNode(graph, node.id);
            selectedNodeId = graph.nodes[0]?.id || null;
            saveGraph();
            redrawAll();
          },
        }, L("删除该节点", "Delete Node")),
      ),
    );
    inspectorHost.replaceChildren(fs);
  }

  function redrawAll() {
    redrawStage();
    redrawInspector();
  }

  async function executeCurrentGraph() {
    statusOut.textContent = L("正在执行节点图...", "Executing node graph...");
    outputHost.replaceChildren();
    try {
      for (const n of graph.nodes) {
        if (!n.opId.startsWith("@")) await engine.ensureOp(n.opId);
      }
      const res = await core.executeGraph(graph, {});
      lastExecResult = res;
      statusOut.textContent = res.ok
        ? L(`节点图执行完成 (${res.elapsedMs} ms) ✓`, `Graph executed (${res.elapsedMs} ms) ✓`)
        : L(`节点图执行出错：${(res.errors || []).map((e) => e.message).join("；")}`, `Errors: ${(res.errors || []).map((e) => e.message).join("; ")}`);
      redrawStage();

      const outNodes = graph.nodes.filter((n) => n.opId === "@output");
      const targets = outNodes.length ? outNodes : [graph.nodes[graph.nodes.length - 1]].filter(Boolean);
      const cards = [];
      for (const n of targets) {
        const entry = res.outputs?.get ? res.outputs.get(n.id) : null;
        const val = entry?.out ?? res.terminal;
        const text = typeof val === "string"
          ? val
          : (val?.text ?? (val?.bytes ? engine.io.bytesToHex(val.bytes, { space: true }) : JSON.stringify(val ?? "", null, 2)));
        cards.push(
          el("fieldset", null,
            el("legend", null, `${n.id} (${n.opId})`),
            el("pre", null, el("code", null, String(text || "").slice(0, 8000))),
            el("button", { type: "button", onclick: () => copyText(String(text || "")) }, L("复制", "Copy")),
          ),
        );
      }
      outputHost.replaceChildren(...cards);
    } catch (e) {
      statusOut.textContent = L("执行失败：", "Execution error: ") + (e?.message || e);
    }
  }

  const importInp = el("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
  importInp.addEventListener("change", async () => {
    const f = importInp.files?.[0];
    if (!f) return;
    try {
      const imp = core.importGraphJSON(await f.text());
      graph = imp.graph || imp;
      selectedNodeId = graph.nodes[0]?.id || null;
      saveGraph();
      redrawAll();
      statusOut.textContent = L("已导入节点图 JSON ✓", "Imported graph JSON ✓");
    } catch (e) {
      statusOut.textContent = L("导入失败：", "Import failed: ") + (e?.message || e);
    }
    importInp.value = "";
  });

  redrawAll();

  host.replaceChildren(
    ...[
      embedded ? null : el("h1", null, L("节点视图 · 可视化有向图引擎（极简原生）", "Node View · Visual DAG Engine")),
      el("div", { class: "min-row" },
        opSearch,
        opSel,
        el("button", { type: "button", onclick: () => addNodeToCanvas(opSel.value) }, L("+ 添加节点", "+ Add Node")),
        el("button", { type: "button", onclick: executeCurrentGraph }, L("▶ 运行节点图", "▶ Run Graph")),
        el("button", {
          type: "button",
          onclick: () => downloadText(core.exportGraphJSON(graph), "ebcrypto-nodegraph.json", "application/json"),
        }, L("导出 JSON", "Export JSON")),
        el("button", { type: "button", onclick: () => importInp.click() }, L("导入 JSON", "Import JSON")),
        importInp,
        el("button", {
          type: "button",
          onclick: () => { graph = core.emptyGraph(); selectedNodeId = null; saveGraph(); redrawAll(); },
        }, L("清空画布", "Clear Canvas")),
      ),
      el("div", { class: "min-row" },
        el("strong", null, L("连线：", "Connect: ")),
        srcSel,
        " → ",
        dstSel,
        el("button", {
          type: "button",
          onclick: () => {
            const s = graph.nodes.find((n) => n.id === srcSel.value);
            const d = graph.nodes.find((n) => n.id === dstSel.value);
            if (!s || !d || s.id === d.id) return;
            const res = core.connect(graph, { node: s.id, port: "out" }, { node: d.id, port: "in" });
            if (res.ok) {
              graph = res.graph;
              saveGraph();
              redrawStage();
            } else {
              statusOut.textContent = L("连线拒绝：", "Rejected: ") + (res.errors || []).map((e) => e.message).join("；");
            }
          },
        }, L("连接", "Connect")),
      ),
      el("p", null, statusOut),
      el("div", { class: "min-nv-shell" }, stageHost, inspectorHost),
      outputHost,
    ].filter(Boolean),
  );
}
