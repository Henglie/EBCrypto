// Unified interactive visual contract workbench panel for Rotor Machines (19),
// Square/Grille/Transposition Ciphers (35), Matrix/K-Map/Graph (18 + Hill), and Physical Tools (15).
// Pure native DOM + core contracts; zero frameworks, zero external dependencies.
import {
  hasRotorMachineContract,
  parseMachineParams,
  describeMachineVisualState,
} from "../engine/domains/visualContracts.js";
import {
  hasSquareCipherContract,
  getSquareCipherContract,
  buildPreview as buildSquarePreview,
  toggleStencilCell,
  serializeConfig as serializeSquareConfig,
} from "../engine/domains/visualContracts.js";
import {
  getMatrixGraphSpec,
  defaultMatrixGraphState,
  serializeMatrixGraph,
  parseMatrixGraph,
  setMatrixCell,
  resizeMatrixGrid,
  transposeMatrixGrid,
  identityMatrixGrid,
  cycleKmapCell,
  kmapLayout,
  kmapToBooleanExpr,
  addGraphNode,
  upsertGraphEdge,
  removeGraphEdge,
  MATRIX_GRAPH_PRESETS,
} from "../engine/domains/visualContracts.js";
import {
  hasBoardGridAdapter,
  getBoardGridSpec,
  hillKeyToMatrix,
  hillMatrixToKey,
  inspectHillMatrix,
  BOARD_GRID_PRESETS,
} from "../engine/domains/visualContracts.js";
import {
  getPhysicalToolSpec,
  defaultPhysicalToolState,
  serializePhysicalTool,
  IEC_60062_COLORS,
  setResistorBand,
  evaluateResistorBands,
  formatOhms,
  setCapacitorBand,
  evaluateCapacitor,
  toggleSorobanHeaven,
  setSorobanEarth,
  sorobanValue,
  DICE_UNICODE,
  appendDie,
  removeDie,
  appendDominoTile,
  removeDominoTile,
  dominoUnicode,
  buildTwoOctavePiano,
  appendStaffNote,
  removeStaffNote,
  midiToNoteName,
  DTMF_KEYPAD_LAYOUT,
  pressDtmfKey,
  backspaceDtmfKey,
  setColorRgb,
  rgbToHex,
  computeBarcode1dPreview,
  rotateCadranWheel,
  cadranKeyString,
  PHYSICAL_TOOL_PRESETS,
} from "../engine/domains/visualContracts.js";

const RESISTOR_COLOR_ZH = Object.freeze({
  black: "黑",
  brown: "棕",
  red: "红",
  orange: "橙",
  yellow: "黄",
  green: "绿",
  blue: "蓝",
  violet: "紫",
  gray: "灰",
  white: "白",
  gold: "金",
  silver: "银",
  none: "无",
});

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "onclick" || k === "oninput" || k === "onchange") node.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const ch of children.flat()) {
    if (ch == null || ch === false) continue;
    node.append(typeof ch === "string" ? document.createTextNode(ch) : ch);
  }
  return node;
};

function formatRotorSlotChip(s) {
  const win = s.window !== undefined && s.window !== null
    ? String(s.window)
    : (s.windowCyrillic && s.windowLatin
      ? `${s.windowCyrillic}/${s.windowLatin}`
      : (s.windowCyrillic ?? s.windowLatin ?? "—"));
  const rotorPart = s.rotor !== undefined && s.rotor !== null && s.rotor !== ""
    ? String(s.rotor)
    : (s.role ? String(s.role) : "");
  const ringVal = s.ring ?? s.ringCyrillic ?? s.ringIndex ?? s.alphaRingLabel ?? s.alphaRingIndex;
  const ringPart = ringVal !== undefined && ringVal !== null && ringVal !== "" ? ` R${ringVal}` : "";
  const offPart = s.active === false ? " (off)" : "";
  return `${s.slot}: ${rotorPart}[${win}]${ringPart}${offPart}`;
}

export function detectVisualContractFamily(opId) {
  if (!opId) return null;
  if (hasSquareCipherContract(opId)) return "square";
  if (hasRotorMachineContract(opId)) return "rotor";
  if (getMatrixGraphSpec(opId)) return "matrix";
  if (getPhysicalToolSpec(opId)) return "physical";
  if (hasBoardGridAdapter(opId) && getBoardGridSpec(opId)?.sharedPrimitive === "matrix-grid") return "matrix";
  return null;
}

export function mountVisualContractPanel({
  container,
  op,
  input,
  getParams = () => ({}),
  onParamsChange = () => {},
  onInputChange = () => {},
  locale = "zh",
}) {
  if (!container || !op || !op.id) return null;
  const family = detectVisualContractFamily(op.id);
  if (!family) return null;
  const isZh = locale !== "en";
  const L = (zh, en) => (isZh ? zh : en);

  const root = el("details", {
    class: "visual-contract-panel",
    open: true,
    "data-visual-family": family,
    "data-visual-op": op.id,
    style: {
      border: "1px solid var(--outline-var)",
      borderRadius: "10px",
      padding: "10px 12px",
      marginBottom: "10px",
      background: "var(--surface-1)",
      color: "var(--on-surface)",
    },
  });
  const familyTitle = {
    square: L("方阵 / 格栅 / 换位交互可视化", "Square / Grille / Transposition Visualizer"),
    rotor: L("历史转子与机械密码机状态面板", "Historical Rotor & Machine Panel"),
    matrix: L("矩阵 / 卡诺图 / 图论可视化编辑器", "Matrix / K-Map / Graph Editor"),
    physical: L("物理与视觉专用交互输入器", "Physical & Visual Interactive Input"),
  }[family];
  const summary = el("summary", { style: { cursor: "pointer", fontWeight: "600", marginBottom: "8px" } }, familyTitle);
  const body = el("div", { class: "visual-contract-body", style: { display: "flex", flexDirection: "column", gap: "8px" } });
  root.append(summary, body);

  const writeInput = (text) => {
    const val = String(text ?? "");
    if (input && input.value !== val) {
      input.value = val;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    onInputChange(val);
  };

  let matState = null;
  let physState = null;
  let presetIdx = 0;
  let stencilDraftParams = null;
  let hillFormatPref = null;
  let lastHillSig = null;

  function renderSquare() {
    body.replaceChildren();
    try {
      const liveParams = getParams() || {};
      const spec = getSquareCipherContract(op.id);
      const isGrille = spec.primitive === "grille-stencil";
      if (isGrille && stencilDraftParams && Object.keys(stencilDraftParams).some((k) => String(liveParams[k] ?? "") !== String(stencilDraftParams[k] ?? ""))) {
        stencilDraftParams = null;
      }
      const params = isGrille && stencilDraftParams ? { ...liveParams, ...stencilDraftParams } : liveParams;
      const preview = buildSquarePreview(op.id, String(input?.value || ""), params, { allowInvalid: isGrille });
      if (!preview) return;
      const stencil = isGrille
        ? (preview.config?.matrix || preview.matrix || preview.stencil || preview.mask)
        : (preview.stencil || preview.mask);

      const metaRow = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", fontSize: "12px" } },
        el("span", { class: "chip-btn", style: { pointerEvents: "none" } }, `${spec.primitive}`),
      );
      const cov = preview.rotationCoverage || preview.validation?.checks?.rotationCoverage || preview.validation?.checks?.rotationCheck;
      if (cov) {
        let holeCount = 0;
        let expectedHoles = cov.expectedHoleCount;
        if (Array.isArray(stencil) && stencil.length) {
          for (const rArr of stencil) for (const cell of rArr) if (cell) holeCount++;
          if (expectedHoles == null) {
            const n = stencil.length;
            expectedHoles = Math.floor((n * n - (n % 2)) / 4);
          }
        }
        const progressTag = expectedHoles != null ? ` (${holeCount} / ${expectedHoles} ${L("孔", "holes")})` : "";
        let issueDetail = cov.reason || cov.errors?.[0]?.message || L("未完成覆盖", "incomplete coverage");
        if (!cov.ok && (cov.overlaps?.length || cov.uncovered?.length)) {
          const parts = [];
          if (cov.overlaps?.length) parts.push(L(`重叠 ${cov.overlaps.length} 格`, `${cov.overlaps.length} overlap`));
          if (cov.uncovered?.length) parts.push(L(`未覆盖 ${cov.uncovered.length} 格`, `${cov.uncovered.length} uncovered`));
          issueDetail = parts.join(" · ");
        }
        metaRow.append(el("span", {
          "data-grille-status": cov.ok ? "valid" : "draft",
          style: { fontWeight: "600", color: cov.ok ? "var(--ok, #15803d)" : "var(--err, #dc2626)" },
        }, cov.ok
          ? L(`90° 旋转四象限覆盖 100% 合法${progressTag}`, `90° 4-quadrant coverage: 100% valid${progressTag}`)
          : L(`格栅草稿${progressTag}：${issueDetail}`, `Grille draft${progressTag}: ${issueDetail}`)));
      }
      body.append(metaRow);

      // 1) Keyed square tables
      const rawSquares = Array.isArray(preview.squares) && preview.squares.length
        ? preview.squares
        : (!isGrille && Array.isArray(preview.config?.matrix)
          ? [{ label: "", matrix: preview.config.matrix, rowLabels: preview.rowLabels, colLabels: preview.colLabels }]
          : (preview.square ? [preview.square] : []));
      if (rawSquares.length) {
        const wrap = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "12px" } });
        for (const sq of rawSquares.slice(0, 4)) {
          const rows = sq.matrix || sq.grid || sq.rows || [];
          const cols = rows[0]?.length || 0;
          if (!cols) continue;
          const tbl = el("div", { style: { display: "inline-flex", flexDirection: "column", gap: "2px" } });
          if (sq.label) tbl.append(el("small", { style: { opacity: "0.75" } }, sq.label));
          const colHeaders = Array.isArray(sq.colLabels) ? sq.colLabels : (Array.isArray(sq.colHeaders) ? sq.colHeaders : null);
          const rowHeaders = Array.isArray(sq.rowLabels) ? sq.rowLabels : (Array.isArray(sq.rowHeaders) ? sq.rowHeaders : null);
          if (colHeaders && colHeaders.length === cols) {
            tbl.append(el("div", { style: { display: "grid", gridTemplateColumns: `22px repeat(${cols}, 28px)`, gap: "2px", fontSize: "11px", textAlign: "center", opacity: "0.7" } },
              el("span", {}, ""), ...colHeaders.map((c) => el("span", {}, String(c))),
            ));
          }
          rows.forEach((rArr, ri) => {
            const rLab = rowHeaders ? String(rowHeaders[ri] ?? "") : String(ri + 1);
            tbl.append(el("div", { style: { display: "grid", gridTemplateColumns: `22px repeat(${cols}, 28px)`, gap: "2px" } },
              el("span", { style: { fontSize: "11px", textAlign: "center", lineHeight: "26px", opacity: "0.7" } }, rLab),
              ...rArr.map((ch, ci) => el("button", {
                type: "button",
                class: "chip-btn",
                style: { padding: "2px", minWidth: "28px", height: "26px", fontFamily: "monospace", fontSize: "12px" },
                title: `${rLab}${colHeaders ? colHeaders[ci] : ci + 1} → ${ch}`,
                onclick: () => writeInput(String(input?.value || "") + String(ch)),
              }, String(ch))),
            ));
          });
          wrap.append(tbl);
        }
        body.append(wrap);
      }

      // 2) Stencil / Grille clickable hole grid (draft-safe intermediate editing)
      if (Array.isArray(stencil) && stencil.length && Array.isArray(stencil[0])) {
        const n = stencil.length;
        const grid = el("div", { style: { display: "grid", gridTemplateColumns: `repeat(${n}, 30px)`, gap: "3px" } });
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const openHole = Boolean(stencil[r][c]);
          grid.append(el("button", {
            type: "button",
            class: "chip-btn",
            "aria-pressed": String(openHole),
            "data-grille-cell": `${r},${c}`,
            style: { width: "30px", height: "30px", padding: "0", fontWeight: openHole ? "700" : "400" },
            onclick: () => {
              try {
                const toggled = toggleStencilCell(op.id, params, r, c);
                const nextParams = toggled?.params && typeof toggled.params === "object"
                  ? toggled.params
                  : serializeSquareConfig(op.id, toggled.config || toggled, { allowInvalid: true });
                if (nextParams && typeof nextParams === "object") {
                  stencilDraftParams = { ...nextParams };
                  onParamsChange(nextParams);
                }
                renderSquare();
              } catch {}
            },
          }, openHole ? "○" : "■"));
        }
        body.append(grid);
      }

      // 3) Transposition preview matrix
      if (Array.isArray(preview.grid) && preview.grid.length && !rawSquares.length && !stencil) {
        const tbl = el("div", { style: { overflowX: "auto", fontFamily: "monospace", fontSize: "12px" } });
        if (Array.isArray(preview.columnOrder) && preview.columnOrder.length) {
          tbl.append(el("div", { style: { opacity: "0.75", marginBottom: "4px" } },
            L("列读出序：", "Column order: ") + preview.columnOrder.join(" · "),
          ));
        }
        const pre = preview.grid.slice(0, 8).map((r) => r.map((x) => (x == null || x === "" ? "·" : String(x))).join(" ")).join("\n");
        tbl.append(el("pre", { style: { margin: "0", padding: "6px 8px", borderRadius: "6px", background: "var(--surface, rgba(127,127,127,0.06))" } }, pre));
        body.append(tbl);
      }
    } catch {
      body.append(el("small", { style: { opacity: "0.7" } }, L("请检查当前密钥/参数以更新可视化预览。", "Adjust parameters to update visual preview.")));
    }
  }

  function renderRotor() {
    body.replaceChildren();
    try {
      const params = getParams() || {};
      const parsed = parseMachineParams(op.id, params);
      const vis = describeMachineVisualState(op.id, parsed);
      const row = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", fontSize: "12px" } });
      if (vis?.machineType) row.append(el("span", { style: { fontWeight: "600" } }, String(vis.machineType)));
      if (vis?.summary && typeof vis.summary === "string") row.append(el("span", { style: { opacity: "0.8" } }, vis.summary));
      if (Array.isArray(vis?.banks)) {
        for (const b of vis.banks) {
          if (Array.isArray(b.slots)) {
            for (const s of b.slots) {
              row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } }, formatRotorSlotChip(s)));
            }
          } else {
            const win = b.window ?? b.windowCyrillic ?? b.windowLatin ?? "";
            row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } },
              `${b.label || b.id}: ${b.rotor ?? b.value ?? ""}${win ? ` [${win}]` : ""}`,
            ));
          }
        }
      }
      if (vis?.reflector) {
        const refText = vis.reflector.label ?? vis.reflector.value ?? String(vis.reflector);
        row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } }, `UKW: ${refText}`));
      }
      if (Array.isArray(vis?.plugboard?.pairs)) {
        row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } },
          `Plugboard (${vis.plugboard.pairs.length}): ${vis.plugboard.pairs.join(" ") || "—"}`,
        ));
      } else if (vis?.plugboard?.kind === "punch-card") {
        row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } },
          vis.plugboard.isIdentity
            ? L("穿孔卡：默认", "Card: Default")
            : L(`穿孔卡：${vis.plugboard.activeCount}/${vis.plugboard.contacts}`, `Card: ${vis.plugboard.activeCount}/${vis.plugboard.contacts}`),
        ));
      }
      if (Array.isArray(vis?.wheels)) {
        for (const w of vis.wheels.slice(0, 12)) {
          const wName = w.label || w.name || w.id || "";
          const wVal = w.startLabel ?? w.startIndex ?? w.pos ?? (w.activePinCount != null ? `${w.activePinCount} pins` : "");
          row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } }, `${wName}: ${wVal}`));
        }
      }
      if (Array.isArray(vis?.switches)) {
        for (const sw of vis.switches) {
          row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } },
            `${sw.label || sw.id}: ${sw.position ?? ""}${sw.role ? ` (${sw.role})` : ""}`,
          ));
        }
      }
      if (Array.isArray(vis?.tracks)) {
        const alignPair = vis.alignment?.anchorPair || vis.alignment?.zenithPair || "";
        row.append(el("span", { class: "chip-btn", style: { pointerEvents: "none" } },
          L(`轨道/转盘数：${vis.tracks.length}`, `Tracks/Disks: ${vis.tracks.length}`) + (alignPair ? ` (${alignPair})` : ""),
        ));
      }
      body.append(row);
    } catch (err) {
      body.append(el("small", { style: { color: "var(--err, #dc2626)" } }, L("配置校验告警：", "Config check: ") + (err?.message || String(err))));
    }
  }

  function renderHillMatrix(force = false) {
    const params = getParams() || {};
    const alphabet = typeof params.alphabet === "string" ? params.alphabet : "";
    const rawKey = typeof params.key === "string" && params.key.trim() ? params.key : "GYBNQKURP";
    const sig = JSON.stringify([rawKey, alphabet, hillFormatPref]);
    if (!force && body.childElementCount > 0 && lastHillSig === sig) return;
    lastHillSig = sig;
    body.replaceChildren();

    const bar = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" } },
      el("button", {
        type: "button",
        class: "chip-btn",
        onclick: () => {
          const list = BOARD_GRID_PRESETS.hill || [];
          if (!list.length) return;
          const preset = list[presetIdx++ % list.length]();
          if (preset?.params) {
            hillFormatPref = preset.keyFormat || null;
            lastHillSig = null;
            onParamsChange({ ...preset.params });
            renderHillMatrix(true);
          }
        },
      }, L("载入示例", "Load Example")),
    );

    let parsed;
    try {
      parsed = hillKeyToMatrix(rawKey, alphabet);
    } catch (err) {
      body.append(
        bar,
        el("small", { "data-hill-status": "error", style: { color: "var(--err, #dc2626)" } },
          L("密钥矩阵解析告警：", "Hill key matrix error: ") + (err?.message || String(err))),
      );
      return;
    }

    const matrix = parsed.matrix.map((row) => row.slice());
    const n = parsed.size;
    const mod = parsed.modulus;
    const alphaChars = alphabet ? [...alphabet] : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    let keyFormat = alphabet ? "alphabet" : (hillFormatPref || parsed.keyFormat || "letters");
    if (!alphabet && keyFormat === "alphabet") keyFormat = "letters";

    const statusBadge = el("span", { "data-hill-status": "", style: { fontSize: "12px", fontWeight: "600" } });
    const updateStatus = (info) => {
      statusBadge.setAttribute("data-hill-status", info.invertible ? "invertible" : "singular");
      statusBadge.style.color = info.invertible ? "var(--ok, #15803d)" : "var(--err, #dc2626)";
      statusBadge.textContent = info.invertible
        ? L(`${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · 可逆 ✓`, `${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · invertible ✓`)
        : L(`${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · 不可逆 (gcd=${info.gcd})`, `${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · singular (gcd=${info.gcd})`);
    };
    const commitHill = () => {
      try {
        const info = inspectHillMatrix(matrix, alphabet);
        updateStatus(info);
        const nextKey = hillMatrixToKey(matrix, { alphabet, keyFormat });
        lastHillSig = JSON.stringify([nextKey, alphabet, hillFormatPref]);
        onParamsChange({ key: nextKey });
      } catch {}
    };

    for (const dim of [2, 3, 4]) {
      bar.append(el("button", {
        type: "button",
        class: "chip-btn",
        "aria-pressed": String(n === dim),
        "data-hill-order": String(dim),
        onclick: () => {
          const next = Array.from({ length: dim }, (_, r) =>
            Array.from({ length: dim }, (_, c) => (matrix[r]?.[c] !== undefined ? matrix[r][c] : (r === c ? 1 : 0))),
          );
          try {
            const nextKey = hillMatrixToKey(next, { alphabet, keyFormat });
            lastHillSig = null;
            onParamsChange({ key: nextKey });
            renderHillMatrix(true);
          } catch {}
        },
      }, `${dim}×${dim}`));
    }
    if (!alphabet) {
      bar.append(el("button", {
        type: "button",
        class: "chip-btn",
        onclick: () => {
          keyFormat = keyFormat === "numbers" ? "letters" : "numbers";
          hillFormatPref = keyFormat;
          commitHill();
          lastHillSig = null;
          renderHillMatrix(true);
        },
      }, keyFormat === "numbers" ? L("格式：数字", "Format: Numbers") : L("格式：字母", "Format: Letters")));
    }

    updateStatus(inspectHillMatrix(matrix, alphabet));
    bar.append(statusBadge);
    body.append(bar);

    const grid = el("div", { style: { display: "grid", gridTemplateColumns: `repeat(${n}, minmax(48px, 64px))`, gap: "4px", overflowX: "auto" } });
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const val = matrix[r][c];
      const inp = el("input", {
        type: "text",
        inputmode: "numeric",
        value: String(val),
        "data-hill-cell": `${r},${c}`,
        title: `${val}${alphaChars[val] !== undefined ? ` (${alphaChars[val]})` : ""}`,
        style: { width: "100%", textAlign: "center", fontFamily: "monospace", padding: "4px" },
        oninput: () => {
          const raw = inp.value.trim();
          let num = null;
          if (/^-?\d+$/.test(raw)) {
            const parsedNum = Number(raw);
            if (Number.isSafeInteger(parsedNum)) num = ((parsedNum % mod) + mod) % mod;
          } else if (raw.length === 1) {
            const idx = alphabet ? alphaChars.indexOf(raw) : alphaChars.indexOf(raw.toUpperCase());
            if (idx >= 0) num = idx;
          }
          if (num === null) return;
          matrix[r][c] = num;
          inp.title = `${num}${alphaChars[num] !== undefined ? ` (${alphaChars[num]})` : ""}`;
          commitHill();
        },
      });
      grid.append(inp);
    }
    body.append(grid);
  }

  function renderMatrix() {
    const spec = getMatrixGraphSpec(op.id);
    if (!spec) {
      if (op.id === "hill" || hasBoardGridAdapter(op.id)) {
        renderHillMatrix();
      }
      return;
    }
    body.replaceChildren();
    if (!matState) {
      try {
        const raw = String(input?.value || "").trim();
        matState = raw ? parseMatrixGraph(spec, raw, getParams()) : defaultMatrixGraphState(spec, getParams());
      } catch {
        matState = defaultMatrixGraphState(spec, getParams());
      }
    }
    const commitMat = () => {
      try {
        const text = serializeMatrixGraph(spec, matState, getParams());
        writeInput(text);
      } catch {}
    };
    const bar = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" } },
      el("button", {
        type: "button", class: "chip-btn",
        onclick: () => {
          const list = MATRIX_GRAPH_PRESETS[spec.tool] || [];
          if (list.length) {
            const p = list[presetIdx++ % list.length];
            matState = typeof p === "function" ? p() : structuredClone(p.state || p);
            renderMatrix(); commitMat();
          }
        },
      }, L("载入示例", "Load Example")),
    );

    if (spec.archetype === "matrix-grid" && Array.isArray(matState.matrixA)) {
      const rows = matState.matrixA.length;
      const cols = matState.matrixA[0]?.length || 1;
      bar.append(
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = resizeMatrixGrid(matState, Math.min(8, rows + 1), cols); renderMatrix(); commitMat(); } }, L("+行", "+Row")),
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = resizeMatrixGrid(matState, Math.max(1, rows - 1), cols); renderMatrix(); commitMat(); } }, L("-行", "-Row")),
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = resizeMatrixGrid(matState, rows, Math.min(8, cols + 1)); renderMatrix(); commitMat(); } }, L("+列", "+Col")),
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = resizeMatrixGrid(matState, rows, Math.max(1, cols - 1)); renderMatrix(); commitMat(); } }, L("-列", "-Col")),
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = transposeMatrixGrid(matState); renderMatrix(); commitMat(); } }, L("转置 Aᵀ", "Transpose")),
        el("button", { type: "button", class: "chip-btn", onclick: () => { matState = identityMatrixGrid(matState, Math.min(rows, cols)); renderMatrix(); commitMat(); } }, L("单位阵 I", "Identity")),
      );
      body.append(bar);
      const grid = el("div", { style: { display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(48px, 64px))`, gap: "4px", overflowX: "auto" } });
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const inp = el("input", {
          type: "text", value: String(matState.matrixA[r][c] ?? "0"), "data-mat-cell": `${r},${c}`,
          style: { width: "100%", textAlign: "center", fontFamily: "monospace", padding: "4px" },
          oninput: () => { try { matState = setMatrixCell(matState, r, c, inp.value.trim() || "0"); commitMat(); } catch {} },
        });
        grid.append(inp);
      }
      body.append(grid);
    } else if (spec.archetype === "kmap-truth" && Array.isArray(matState.cells)) {
      const varCount = matState.varCount || (Array.isArray(matState.vars) ? matState.vars.length : 3);
      const lay = kmapLayout(varCount, matState.vars);
      const colCodes = lay.colCodes || lay.colLabels || [];
      const rowCodes = lay.rowCodes || lay.rowLabels || [];
      bar.append(el("span", { style: { fontFamily: "monospace", fontSize: "12px" } }, kmapToBooleanExpr(matState, { minimized: true })));
      body.append(bar);
      const grid = el("div", { style: { display: "grid", gridTemplateColumns: `48px repeat(${colCodes.length}, 42px)`, gap: "3px" } },
        el("span", { style: { fontSize: "11px", opacity: "0.7" } }, `${lay.rowVars.join("")}\\${lay.colVars.join("")}`),
        ...colCodes.map((cl) => el("span", { style: { fontSize: "11px", textAlign: "center", opacity: "0.7" } }, String(cl))),
      );
      matState.cells.forEach((rowArr, r) => {
        grid.append(el("span", { style: { fontSize: "11px", lineHeight: "30px", opacity: "0.7" } }, String(rowCodes[r] ?? "")));
        rowArr.forEach((val, c) => {
          grid.append(el("button", {
            type: "button", class: "chip-btn", "data-kmap-cell": `${r},${c}`,
            style: { height: "30px", fontFamily: "monospace", fontWeight: val === "1" ? "700" : "400" },
            onclick: () => { matState = cycleKmapCell(matState, r, c); renderMatrix(); commitMat(); },
          }, String(val)));
        });
      });
      body.append(grid);
    } else if (spec.archetype === "graph-editor" && Array.isArray(matState.edges)) {
      const fromInp = el("input", { type: "text", placeholder: "A", style: { width: "44px" } });
      const toInp = el("input", { type: "text", placeholder: "B", style: { width: "44px" } });
      const wInp = el("input", { type: "text", inputmode: "numeric", placeholder: "1", value: "1", style: { width: "44px" } });
      bar.append(fromInp, el("span", {}, "→"), toInp, el("span", {}, "w:"), wInp, el("button", {
        type: "button", class: "chip-btn",
        onclick: () => {
          const u = fromInp.value.trim(), v = toInp.value.trim(), w = Number(wInp.value.trim() || 1);
          if (!u || !v) return;
          try {
            matState = addGraphNode(addGraphNode(matState, u), v);
            matState = upsertGraphEdge(matState, u, v, Number.isFinite(w) ? w : 1);
            renderMatrix(); commitMat();
          } catch {}
        },
      }, L("+ 添加边", "+ Edge")));
      body.append(bar);
      const list = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px" } },
        ...matState.edges.map((e, i) => el("button", {
          type: "button", class: "chip-btn",
          onclick: () => { matState = removeGraphEdge(matState, i); renderMatrix(); commitMat(); },
        }, `${e.from}-${e.to}${e.weight != null ? `:${e.weight}` : ""} ×`)),
      );
      body.append(list);
    } else {
      body.append(bar);
    }
  }

  function renderPhysical() {
    body.replaceChildren();
    const spec = getPhysicalToolSpec(op.id);
    if (!spec) return;
    if (!physState) physState = defaultPhysicalToolState(spec, getParams());
    const commitPhys = () => {
      try { writeInput(serializePhysicalTool(spec, physState, getParams())); } catch {}
    };
    const bar = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" } },
      el("button", {
        type: "button", class: "chip-btn",
        onclick: () => {
          const list = PHYSICAL_TOOL_PRESETS[spec.tool] || [];
          if (list.length) {
            const p = list[presetIdx++ % list.length];
            physState = typeof p === "function" ? p() : structuredClone(p.state || p);
            renderPhysical(); commitPhys();
          }
        },
      }, L("载入示例", "Load Example")),
    );

    if (spec.tool === "d4-resistor" && Array.isArray(physState.bands)) {
      try {
        const ev = evaluateResistorBands(physState);
        bar.append(el("strong", {}, `${formatOhms(ev.ohms)}${ev.tolerancePct != null ? ` ±${ev.tolerancePct}%` : ""}`));
      } catch {}
      body.append(bar);
      const colors = Object.keys(IEC_60062_COLORS);
      physState.bands.forEach((col, idx) => {
        const row = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" } },
          el("small", { style: { minWidth: "48px" } }, L(`第${idx + 1}环`, `B${idx + 1}`)),
          ...colors.map((c) => {
            const info = IEC_60062_COLORS[c];
            return el("button", {
              type: "button", class: "chip-btn", "aria-pressed": String(col === c),
              style: {
                padding: "2px 6px", fontSize: "11px",
                borderColor: info.hex, boxShadow: col === c ? `inset 0 0 0 2px ${info.hex}` : "none",
              },
              onclick: () => { try { physState = setResistorBand(physState, idx, c); renderPhysical(); commitPhys(); } catch {} },
            }, isZh ? (RESISTOR_COLOR_ZH[c] || c) : c);
          }),
        );
        body.append(row);
      });
    } else if (spec.tool === "d4-capacitor") {
      try {
        const ev = evaluateCapacitor(physState);
        const capStr = ev.microfarads >= 1 ? `${ev.microfarads} µF` : (ev.nanofarads >= 1 ? `${ev.nanofarads} nF` : `${ev.picofarads} pF`);
        bar.append(el("strong", {}, `${ev.code} · ${capStr}${ev.tolerancePct != null ? ` ±${ev.tolerancePct}%` : ""}`));
      } catch {}
      body.append(bar);
      for (const [slot, lbl] of [["digit1", L("第1位", "D1")], ["digit2", L("第2位", "D2")], ["multiplier", L("倍率", "Mul")]]) {
        body.append(el("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" } },
          el("small", { style: { minWidth: "42px" } }, lbl),
          ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => el("button", {
            type: "button", class: "chip-btn", "aria-pressed": String(physState[slot] === d),
            onclick: () => { try { physState = setCapacitorBand(physState, slot, d); renderPhysical(); commitPhys(); } catch {} },
          }, String(d))),
        ));
      }
      body.append(el("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" } },
        el("small", { style: { minWidth: "42px" } }, L("误差", "Tol")),
        ...["", "J", "K", "M", "Z"].map((tol) => el("button", {
          type: "button", class: "chip-btn", "aria-pressed": String((physState.tolerance || "") === tol),
          onclick: () => { try { physState = setCapacitorBand(physState, "tolerance", tol); renderPhysical(); commitPhys(); } catch {} },
        }, tol || L("无", "None"))),
      ));
    } else if (spec.tool === "num-soroban") {
      const rods = Array.isArray(physState.columns) ? physState.columns : (Array.isArray(physState.rods) ? physState.rods : []);
      const sv = sorobanValue(physState);
      const svText = typeof sv === "object" && sv !== null ? (sv.decimal ?? String(sv.numeric ?? "")) : String(sv);
      bar.append(el("strong", {}, L("算盘值：", "Value: ") + svText));
      body.append(bar);
      const row = el("div", { style: { display: "flex", gap: "6px", overflowX: "auto" } });
      rods.forEach((rod, idx) => {
        row.append(el("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "4px", border: "1px solid var(--border,#ccc)", borderRadius: "6px" } },
          el("button", {
            type: "button", class: "chip-btn", "aria-pressed": String(Boolean(rod.heaven)),
            onclick: () => { physState = toggleSorobanHeaven(physState, idx); renderPhysical(); commitPhys(); },
          }, rod.heaven ? "●5" : "○0"),
          el("button", {
            type: "button", class: "chip-btn",
            onclick: () => { physState = setSorobanEarth(physState, idx, ((rod.earth || 0) + 1) % 5); renderPhysical(); commitPhys(); },
          }, `+${rod.earth || 0}`),
        ));
      });
      body.append(row);
    } else if (spec.tool === "num-dice") {
      body.append(bar);
      const faces = Array.isArray(physState.faces) ? physState.faces : (Array.isArray(physState.dice) ? physState.dice : []);
      body.append(
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } },
          ...[1, 2, 3, 4, 5, 6].map((f) => el("button", {
            type: "button", class: "chip-btn", style: { fontSize: "18px" },
            onclick: () => { try { physState = appendDie(physState, f); renderPhysical(); commitPhys(); } catch {} },
          }, `${DICE_UNICODE[f]} ${f}`)),
        ),
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } },
          ...faces.map((f, i) => el("button", {
            type: "button", class: "chip-btn",
            onclick: () => { try { physState = removeDie(physState, i); renderPhysical(); commitPhys(); } catch {} },
          }, `${DICE_UNICODE[f] || f} ×`)),
        ),
      );
    } else if (spec.tool === "num-domino") {
      body.append(bar);
      const tiles = [[0, 0], [1, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6]];
      body.append(
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } },
          ...tiles.map(([a, b]) => el("button", {
            type: "button", class: "chip-btn",
            onclick: () => { try { physState = appendDominoTile(physState, a, b); renderPhysical(); commitPhys(); } catch {} },
          }, `${dominoUnicode(a, b)} ${a}-${b}`)),
        ),
        el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } },
          ...(physState.tiles || []).map((t, i) => el("button", {
            type: "button", class: "chip-btn",
            onclick: () => { try { physState = removeDominoTile(physState, i); renderPhysical(); commitPhys(); } catch {} },
          }, `${t.a}-${t.b} ×`)),
        ),
      );
    } else if (spec.tool === "dtmf-wav") {
      bar.append(
        el("button", { type: "button", class: "chip-btn", onclick: () => { try { physState = backspaceDtmfKey(physState); renderPhysical(); commitPhys(); } catch {} } }, L("退格", "Bksp")),
        el("code", {}, (physState.keys || []).join("")),
      );
      body.append(bar);
      const grid = el("div", { style: { display: "grid", gridTemplateColumns: "repeat(4, 48px)", gap: "4px" } });
      for (const rowKeys of DTMF_KEYPAD_LAYOUT) for (const k of rowKeys) {
        grid.append(el("button", {
          type: "button", class: "chip-btn",
          onclick: () => { try { physState = pressDtmfKey(physState, k); renderPhysical(); commitPhys(); } catch {} },
        }, k));
      }
      body.append(grid);
    } else if (spec.tool === "music-notation" || spec.tool === "music-info" || spec.tool === "d3-midi" || spec.tool === "e3-staff") {
      body.append(bar);
      const piano = buildTwoOctavePiano(4, false);
      body.append(el("div", { style: { display: "flex", flexWrap: "wrap", gap: "3px" } },
        ...piano.map((k) => {
          const noteLabel = k.noteName ?? k.name ?? "";
          return el("button", {
            type: "button", class: "chip-btn",
            style: { padding: "4px 6px", fontSize: "11px", fontWeight: k.isBlack ? "700" : "400" },
            onclick: () => {
              if (spec.tool === "e3-staff") {
                try { physState = appendStaffNote(physState, k.midi, 4, "sharp"); renderPhysical(); commitPhys(); } catch {}
              } else {
                writeInput(noteLabel);
              }
            },
          }, noteLabel);
        }),
      ));
      if (spec.tool === "e3-staff" && Array.isArray(physState.notes)) {
        body.append(el("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px" } },
          ...physState.notes.map((n, i) => el("button", {
            type: "button", class: "chip-btn",
            onclick: () => { try { physState = removeStaffNote(physState, i); renderPhysical(); commitPhys(); } catch {} },
          }, `${midiToNoteName(n.midi, n.accidental === "flat")} ×`)),
        ));
      }
    } else if (spec.tool === "color" || spec.tool === "color-info" || spec.tool === "d2-color") {
      const rgbObj = physState.rgb || { r: physState.r ?? 66, g: physState.g ?? 133, b: physState.b ?? 244 };
      const hex = rgbToHex(rgbObj);
      const hexOut = el("code", {}, hex);
      const picker = el("input", {
        type: "color", value: hex,
        oninput: () => {
          const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(picker.value);
          if (m) {
            physState = setColorRgb(physState, parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
            hexOut.textContent = picker.value.toUpperCase();
            commitPhys();
          }
        },
      });
      bar.append(el("label", { style: { display: "inline-flex", alignItems: "center", gap: "6px" } }, L("选色：", "Pick color:"), picker, hexOut));
      if (spec.tool === "d2-color" && physState.wavelengthNm) {
        bar.append(el("small", {}, `${physState.wavelengthNm} nm`));
      }
      body.append(bar);
    } else if (spec.tool === "d4-barcode1d") {
      try {
        const info = computeBarcode1dPreview(physState);
        bar.append(el("code", {}, `${info.sym.toUpperCase()}: ${info.fullData} (chk ${info.checkDigit})`));
      } catch {}
      body.append(bar);
    } else if (spec.tool === "d1-cadran" && Array.isArray(physState.wheels)) {
      body.append(bar);
      const row = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px" } });
      physState.wheels.forEach((val, idx) => {
        row.append(el("span", { style: { display: "inline-flex", alignItems: "center", gap: "4px" } },
          el("small", {}, `D${idx + 1}:`),
          el("button", {
            type: "button", class: "chip-btn",
            onclick: () => {
              physState = rotateCadranWheel(physState, idx + 1, -1);
              try { onParamsChange({ key: cadranKeyString(physState.wheels, "letters") }); } catch {}
              renderPhysical(); commitPhys();
            },
          }, "−"),
          el("strong", {}, String(val)),
          el("button", {
            type: "button", class: "chip-btn",
            onclick: () => {
              physState = rotateCadranWheel(physState, idx + 1, 1);
              try { onParamsChange({ key: cadranKeyString(physState.wheels, "letters") }); } catch {}
              renderPhysical(); commitPhys();
            },
          }, "+"),
        ));
      });
      body.append(row);
    } else {
      body.append(bar);
    }
  }

  function render() {
    if (family === "square") renderSquare();
    else if (family === "rotor") renderRotor();
    else if (family === "matrix") renderMatrix();
    else if (family === "physical") renderPhysical();
  }

  render();
  container.prepend(root);
  return {
    element: root,
    family,
    sync: render,
    dispose() { root.remove(); },
  };
}
