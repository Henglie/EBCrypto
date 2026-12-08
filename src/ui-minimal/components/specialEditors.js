/*
 * src/ui-minimal/components/specialEditors.js — Full parity native controls for:
 *   1. Complete Parameter Form (fixes sensitive textarea masking, password, image, bigText,
 *      uiHidden, dir/mode/visibleWhen dynamic visibility, parameterFilePolicy file upload,
 *      clean whitespace, byte/bit badge, expand editor dialog!)
 *   2. Symbol Keyboards (scoutStick, pigpen + 9 variants, dancingMen, semaphore)
 *   3. Game Grid Editors (Sudoku, LightsOut, Taquin, Latin, Takuzu)
 *   4. StegSolve Interactive 42-Transform Canvas Viewer
 *   5. CSV Batch Runner (uses engine.batch.createBatchTaskRunner + ZIP export)
 */
import {
  engine,
  el,
  L,
  formatBytes,
  copyText,
  downloadBytes,
  downloadText,
} from "../lib/ctx.js";
import { openExpandEditorDialog } from "../shell/dialogs.js";

/* ============ 1. Complete Parameter Form (100% parity with Normal Edition) ============ */
export function renderParamForm(host, spec, paramValues, currentDir, onChange) {
  host.replaceChildren();
  const visibleParams = (spec.params || []).filter((p) => !p.hiddenByIoView && !p.uiHidden);
  if (!visibleParams.length) return;

  const grid = el("div", { class: "min-param-grid" });
  const fieldEls = new Map();

  const shouldShowParam = (p) => {
    if (p.dir && currentDir && p.dir !== currentDir) return false;
    if (p.mode && paramValues.mode != null) {
      const allowed = Array.isArray(p.mode) ? p.mode : [p.mode];
      if (!allowed.includes(paramValues.mode)) return false;
    }
    if (typeof p.visibleWhen === "function") {
      try { if (!p.visibleWhen(paramValues, currentDir)) return false; } catch { /* show on error */ }
    } else if (p.visibleWhen && typeof p.visibleWhen === "object") {
      for (const [k, expected] of Object.entries(p.visibleWhen)) {
        const cur = paramValues[k];
        if (Array.isArray(expected)) {
          if (!expected.includes(cur)) return false;
        } else if (cur !== expected) {
          return false;
        }
      }
    }
    return true;
  };

  const syncVisibility = () => {
    for (const p of visibleParams) {
      const wrap = fieldEls.get(p.key);
      if (wrap) wrap.hidden = !shouldShowParam(p);
    }
  };

  for (const p of visibleParams) {
    const isWide = p.type === "textarea" || p.ui === "bigText" || p.sensitive || p.type === "image";
    const field = el("div", { class: "min-field" + (isWide ? " min-field-wide" : "") });
    fieldEls.set(p.key, field);

    const curVal = paramValues[p.key] !== undefined ? paramValues[p.key] : p.default;
    const id = `minp_${spec.id}_${p.key}`;
    const sizeBadge = el("small", { class: "min-badge" });

    const updateSize = (val) => {
      const s = String(val ?? "");
      if (!s) { sizeBadge.hidden = true; return; }
      sizeBadge.hidden = false;
      const bytes = new TextEncoder().encode(s).length;
      sizeBadge.textContent = `${s.length}c / ${bytes}B`;
    };

    const head = el("div", { class: "min-field-head" },
      el("label", { for: id }, p.resolvedLabel || p.key),
      sizeBadge,
    );
    sizeBadge.hidden = true;

    const notify = (v) => {
      paramValues[p.key] = v;
      syncVisibility();
      if (typeof onChange === "function") onChange(p.key, v);
    };

    // --- Boolean checkbox ---
    if (p.type === "bool" || p.type === "checkbox") {
      const cb = el("input", {
        type: "checkbox",
        id,
        checked: Boolean(curVal),
        onchange: () => notify(cb.checked),
      });
      field.append(el("label", { for: id }, cb, " ", p.resolvedLabel || p.key));
      if (p.hint || p.description) field.append(el("small", null, p.hint || p.description));
      grid.append(field);
      continue;
    }

    field.append(head);

    // --- Select / Segmented ---
    if (p.type === "select" || Array.isArray(p.options)) {
      if (p.control === "segmented" && Array.isArray(p.options) && p.options.length <= 12) {
        const seg = el("div", { class: "min-row" });
        const btns = [];
        for (const opt of p.options) {
          const btn = el("button", {
            type: "button",
            "aria-pressed": String(String(curVal) === String(opt.value)),
            onclick: () => {
              btns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
              notify(opt.value);
            },
          }, opt.label);
          btns.push(btn);
          seg.append(btn);
        }
        field.append(seg);
      } else {
        const sel = el("select", {
          id,
          onchange: () => {
            const raw = sel.value;
            const match = (p.options || []).find((o) => String(o.value) === raw);
            notify(match ? match.value : raw);
          },
        });
        for (const opt of p.options || []) {
          sel.append(el("option", { value: String(opt.value), selected: String(curVal) === String(opt.value) }, opt.label));
        }
        field.append(sel);
      }
    }
    // --- Image file param ---
    else if (p.type === "image") {
      const fileInp = el("input", { type: "file", id, accept: "image/*" });
      const info = el("small", null, curVal ? L("已载入图片数据", "Image loaded") : L("未选择图片", "No image selected"));
      fileInp.addEventListener("change", () => {
        const f = fileInp.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          info.textContent = `${f.name} (${formatBytes(f.size)})`;
          notify(String(reader.result || ""));
        };
        reader.readAsDataURL(f);
      });
      field.append(fileInp, info);
    }
    // --- Number ---
    else if (p.type === "number") {
      const inp = el("input", {
        type: "number",
        id,
        value: curVal != null ? String(curVal) : "",
        min: p.min != null ? String(p.min) : null,
        max: p.max != null ? String(p.max) : null,
        step: p.step != null ? String(p.step) : "any",
        placeholder: p.resolvedPlaceholder || "",
        oninput: () => notify(inp.value === "" ? p.default : Number(inp.value)),
      });
      field.append(inp);
    }
    // --- Sensitive (BOTH sensitive textarea AND sensitive text / password — fixes leakage bug!) ---
    else if (p.sensitive || p.type === "password") {
      let revealed = false;
      const isMulti = p.type === "textarea" || p.ui === "bigText";
      const ctrl = isMulti
        ? el("textarea", {
            id,
            rows: "4",
            spellcheck: "false",
            placeholder: p.resolvedPlaceholder || "",
            value: String(curVal ?? ""),
            style: { WebkitTextSecurity: "disc" },
          })
        : el("input", {
            id,
            type: "password",
            autocomplete: "off",
            spellcheck: "false",
            placeholder: p.resolvedPlaceholder || "",
            value: String(curVal ?? ""),
          });
      // For browsers lacking -webkit-text-security on textarea, also swap to masked input when hidden
      const maskProxy = isMulti
        ? el("input", {
            type: "password",
            autocomplete: "off",
            spellcheck: "false",
            placeholder: p.resolvedPlaceholder || L("敏感多行内容已遮罩，点「显示」编辑", "Masked secret (click Show to edit)"),
            value: String(curVal ?? ""),
          })
        : null;
      if (isMulti) {
        ctrl.hidden = true;
        maskProxy.addEventListener("input", () => {
          ctrl.value = maskProxy.value;
          updateSize(maskProxy.value);
          notify(maskProxy.value);
        });
      }
      ctrl.addEventListener("input", () => {
        if (maskProxy) maskProxy.value = ctrl.value;
        updateSize(ctrl.value);
        notify(ctrl.value);
      });
      updateSize(curVal);

      const eyeBtn = el("button", {
        type: "button",
        onclick: () => {
          revealed = !revealed;
          eyeBtn.textContent = revealed ? L("隐藏", "Hide") : L("显示", "Show");
          if (isMulti) {
            ctrl.hidden = !revealed;
            ctrl.style.WebkitTextSecurity = revealed ? "none" : "disc";
            maskProxy.hidden = revealed;
          } else {
            ctrl.type = revealed ? "text" : "password";
          }
        },
      }, L("显示", "Show"));

      const expBtn = el("button", {
        type: "button",
        onclick: () => openExpandEditorDialog({
          title: p.resolvedLabel || p.key,
          value: ctrl.value,
          onSave: (v) => {
            ctrl.value = v;
            if (maskProxy) maskProxy.value = v;
            updateSize(v);
            notify(v);
          },
        }),
      }, L("展开", "Expand"));

      const row = el("div", { class: "min-secret-row" }, maskProxy, ctrl, eyeBtn, expBtn);
      field.append(row);
      appendParamFileHelper(field, spec, p, (v) => {
        ctrl.value = v;
        if (maskProxy) maskProxy.value = v;
        updateSize(v);
        notify(v);
      });
    }
    // --- Non-sensitive Textarea / bigText ---
    else if (p.type === "textarea" || p.ui === "bigText") {
      const ta = el("textarea", {
        id,
        rows: "4",
        spellcheck: "false",
        placeholder: p.resolvedPlaceholder || "",
        value: String(curVal ?? ""),
        oninput: () => { updateSize(ta.value); notify(ta.value); },
      });
      updateSize(curVal);
      field.append(ta);
      const tools = el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: () => openExpandEditorDialog({
            title: p.resolvedLabel || p.key,
            value: ta.value,
            onSave: (v) => { ta.value = v; updateSize(v); notify(v); },
          }),
        }, L("展开编辑", "Expand")),
        el("button", {
          type: "button",
          onclick: () => {
            ta.value = ta.value.replace(/\s+/g, "");
            updateSize(ta.value);
            notify(ta.value);
          },
        }, L("去空白", "Strip Spaces")),
      );
      field.append(tools);
      appendParamFileHelper(field, spec, p, (v) => { ta.value = v; updateSize(v); notify(v); });
    }
    // --- Standard Text / Datalist ---
    else {
      const listId = Array.isArray(p.datalist) ? `${id}_list` : null;
      const inp = el("input", {
        type: "text",
        id,
        list: listId,
        spellcheck: "false",
        placeholder: p.resolvedPlaceholder || "",
        value: String(curVal ?? ""),
        oninput: () => { updateSize(inp.value); notify(inp.value); },
      });
      updateSize(curVal);
      const row = el("div", { class: "min-secret-row" },
        inp,
        el("button", {
          type: "button",
          title: L("展开编辑", "Expand"),
          onclick: () => openExpandEditorDialog({
            title: p.resolvedLabel || p.key,
            value: inp.value,
            onSave: (v) => { inp.value = v; updateSize(v); notify(v); },
          }),
        }, "↗"),
      );
      field.append(row);
      if (listId) {
        field.append(el("datalist", { id: listId }, ...p.datalist.map((d) => el("option", { value: String(d) }))));
      }
      appendParamFileHelper(field, spec, p, (v) => { inp.value = v; updateSize(v); notify(v); });
    }

    if (p.hint || p.description) {
      field.append(el("small", null, p.hint || p.description));
    }
    grid.append(field);
  }

  host.append(grid);
  syncVisibility();
  return { syncVisibility };
}

function appendParamFileHelper(field, spec, p, onValue) {
  const policy = p.filePolicy;
  if (!policy || policy.allowed === false) return;
  const fInp = el("input", { type: "file", style: { display: "none" } });
  const msg = el("small");
  fInp.addEventListener("change", async () => {
    const f = fInp.files?.[0];
    if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const decoded = engine.paramFile.decodeParameterFile(bytes, { fileName: f.name, mime: f.type, policy });
      const text = typeof decoded === "string" ? decoded : (decoded?.text ?? decoded?.value ?? "");
      onValue(text);
      msg.textContent = L(`已从 ${f.name} 载入 (${formatBytes(f.size)})`, `Loaded ${f.name} (${formatBytes(f.size)})`);
    } catch (e) {
      msg.textContent = L("载入失败：", "Load failed: ") + (e?.message || e);
    }
    fInp.value = "";
  });
  field.append(
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: () => fInp.click() }, L("从文件导入参数", "Load from File")),
      fInp,
      msg,
    ),
  );
}

/* ============ 2. Original-Image & Glyph Symbol Keyboard (all 34 catalog ops + variants) ============ */
export async function renderSymbolKeyboard(host, opId, params, onSetText, getCurrentText) {
  host.replaceChildren();
  try {
    const [catMod, adapter] = await Promise.all([
      engine.views.special.loadSymbolCatalog(),
      engine.views.special.loadSymbolAdapter(),
    ]);
    const catalog = catMod.default || catMod || [];
    const definition = Array.isArray(catalog) ? catalog.find((item) => item.opId === opId) : null;
    if (!definition) return null;
    const syms = adapter.availableSymbols(definition, params || {});
    if (!Array.isArray(syms) || !syms.length) return null;

    let sequence = [];
    let prefix = typeof getCurrentText === "function" ? String(getCurrentText() || "") : "";
    let lastWritten = prefix;

    const applySequence = (next, action = "append") => {
      const cur = typeof getCurrentText === "function" ? String(getCurrentText() || "") : lastWritten;
      if (cur !== lastWritten) {
        prefix = cur;
        sequence = action === "append" ? next.slice(-1) : [];
      } else {
        sequence = next.slice();
      }
      if (action === "clear") prefix = "";
      const suffix = adapter.serializeSymbolSequence(definition, sequence, params || {});
      const sep = prefix && suffix ? " " : "";
      const combined = prefix + sep + suffix;
      lastWritten = combined;
      onSetText(combined);
    };

    const makeGlyphMedia = (s) => {
      const imgSrc = s.src || s.image || s.url;
      if (!imgSrc && s.glyphText) {
        return el("span", { class: "min-sym-glyph" }, s.glyphText);
      }
      if (!imgSrc) return null;
      const img = el("img", { src: imgSrc, alt: s.letter || s.id || "", loading: "lazy" });
      if (Array.isArray(s.region) && s.region.length === 4) {
        const [x, y, w, h] = s.region;
        img.style.position = "absolute";
        img.style.left = `-${x}px`;
        img.style.top = `-${y}px`;
        if (s.width) img.style.width = `${s.width}px`;
        if (s.height) img.style.height = `${s.height}px`;
        return el("span", { class: "min-sym-crop", style: { width: `${w}px`, height: `${h}px` } }, img);
      }
      return img;
    };

    const fs = el("fieldset", { "data-symbol-keyboard": opId },
      el("legend", null, L(`符号键盘（点击输入，共 ${syms.length} 枚）`, `Symbol Keyboard (${syms.length} glyphs)`)),
    );
    const noteText = L(definition.legacyWarning || "", definition.legacyWarningEn || "");
    if (noteText) fs.append(el("p", null, el("small", null, noteText)));

    const grid = el("div", { class: "min-sym-grid" });
    for (const s of syms) {
      const label = s.subLabel || s.letter || s.label || s.id || "—";
      const aria = s.letter
        ? `${s.letter}${s.flagged ? L(" · 词尾旗标", " · word end") : ""}`
        : L("未分配或未适配图符", "Unsupported symbol");
      grid.append(
        el("button", {
          type: "button",
          class: "min-sym-btn",
          "data-symbol": s.id,
          disabled: Boolean(s.disabled),
          title: aria,
          "aria-label": aria,
          onclick: () => applySequence([...sequence, s.id], "append"),
        },
          makeGlyphMedia(s),
          el("small", null, label),
        ),
      );
    }
    const allowSpace = Boolean(definition.supportsSpace || ["scoutStick", "dancingMen"].includes(definition.opId));
    fs.append(
      grid,
      el("div", { class: "min-row" },
        el("button", {
          type: "button",
          disabled: !allowSpace,
          onclick: () => applySequence([...sequence, "@space"], "append"),
        }, L("词间空格", "Word space")),
        el("button", {
          type: "button",
          onclick: () => applySequence(sequence.slice(0, -1), "undo"),
        }, L("撤回一项", "Remove last")),
        el("button", {
          type: "button",
          onclick: () => applySequence([], "clear"),
        }, L("清空", "Clear")),
      ),
      definition.source?.url
        ? el("p", null, el("small", null, L("原图来源：", "Original images: "), el("a", { href: definition.source.url, target: "_blank", rel: "noopener noreferrer" }, "dCode.fr · CC-BY")))
        : null,
    );
    host.append(fs);
    return { reset: () => { sequence = []; prefix = typeof getCurrentText === "function" ? String(getCurrentText() || "") : ""; lastWritten = prefix; } };
  } catch { return null; }
}

/* ============ 3. Interactive Game Grid Editor (Sudoku / LightsOut / Taquin / Latin / Takuzu) ============ */
export async function renderGameGridEditor(host, op, getInputText, setInputText) {
  host.replaceChildren();
  try {
    const gc = await engine.views.special.loadGameContract();
    const decl = gc.gameInputDeclaration(op);
    if (!decl) return;

    const fs = el("fieldset", null,
      el("legend", null, L(`交互式棋盘输入（${decl.kind || op.id}）`, `Interactive Game Grid (${decl.kind || op.id})`)),
    );
    const gridHost = el("div");
    const statusOut = el("small");

    const redraw = () => {
      const board = gc.parseGameText(op, getInputText());
      const rows = board?.rows || [];
      const cols = rows[0]?.length || decl.cols || 4;
      const v = gc.validateGameBoard ? gc.validateGameBoard(op, board) : null;
      statusOut.textContent = v && v.issues?.length
        ? L("冲突提示：", "Conflicts: ") + v.issues.map((x) => x.message || x).join("；")
        : L(`${rows.length}×${cols} 棋盘就绪（可直接点击/输入，下方文本框双向同步）`, `${rows.length}×${cols} grid synced with text box below`);

      const grid = el("div", {
        class: "min-game-grid",
        style: { gridTemplateColumns: `repeat(${Math.max(1, cols)}, minmax(2.1rem, 2.6rem))` },
      });
      rows.forEach((row, r) => {
        row.forEach((cell, c) => {
          if (decl.kind === "lightsout" || decl.kind === "takuzu") {
            const label = cell == null || cell === "." || cell === "?" ? "·" : String(cell);
            grid.append(
              el("button", {
                type: "button",
                class: "min-game-cell",
                onclick: () => {
                  const nextBoard = gc.playGameCell(op, board, r, c);
                  if (nextBoard) {
                    setInputText(gc.gameRowText(op, nextBoard));
                    redraw();
                  }
                },
              }, label),
            );
          } else {
            const inp = el("input", {
              type: "text",
              class: "min-game-cell",
              value: cell == null || cell === "." || cell === "0" && decl.kind === "sudoku" ? "" : String(cell),
              onchange: () => {
                const nextBoard = gc.playGameCell(op, board, r, c, inp.value.trim());
                if (nextBoard) {
                  setInputText(gc.gameRowText(op, nextBoard));
                  redraw();
                }
              },
            });
            grid.append(inp);
          }
        });
      });
      gridHost.replaceChildren(grid);
    };

    redraw();
    fs.append(
      statusOut,
      gridHost,
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: redraw }, L("从文本刷新棋盘", "Sync Grid from Text")),
      ),
    );
    host.append(fs);
  } catch { /* fallback to plain textarea */ }
}

export async function renderFeedbackHistoryEditor(host, op, getText, setText, onRun) {
  if (op.inputEditor?.kind !== 'feedback-history' || op.inputEditor?.game !== 'bulls-cows') return null;
  const contract = await engine.views.special.loadBullsHistory();
  const locale = L('zh', 'en');
  const makeEditor = () => {
  const text = (zh, en) => locale === 'zh' ? zh : en;
  const root = document.createElement('section'); root.className = 'feedback-history'; root.dataset.feedbackHistory = 'bulls-cows';
  const hint = document.createElement('p'); hint.textContent = text('每行填写一次猜测。A：数字和位置正确；B：数字正确但位置不对。3 至 6 位，保留前导 0。', 'One guess per row. A: correct digit and position. B: correct digit elsewhere. Use 3–6 digits; leading zeros are preserved.');
  const rowsHost = document.createElement('div'); rowsHost.className = 'feedback-history-rows';
  const status = document.createElement('p'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const actions = document.createElement('div'); actions.className = 'game-grid-toolbar';
  const makeButton = (label, action, key) => { const button = document.createElement('button'); button.type = 'button'; button.className = 'chip-btn'; button.textContent = label; button.dataset.historyAction = key; button.addEventListener('click', action); return button; };
  let rows = [], lastText = null, sourceError = null, writing = false, disposed = false;
  const empty = () => ({ guess: '', bulls: '', cows: '' });
  function notify(error = null) { sourceError = error; status.textContent = error ? contract.bullsHistoryError(error, locale) : text('历史记录可求解。', 'History is ready to solve.'); status.classList.toggle('error', !!error); status.dataset.valid = String(!error); }
  function validate() { try { contract.validateBullsHistory(rows); notify(); } catch (error) { notify(error); } }
  function write() { writing = true; lastText = contract.serializeBullsHistory(rows); try { setText(lastText); } finally { writing = false; } validate(); }
  function render() {
    rowsHost.replaceChildren();
    rows.forEach((row, index) => {
      const line = document.createElement('div'); line.className = 'feedback-history-row'; line.dataset.historyRow = String(index);
      for (const [key, title] of [['guess', text('猜测', 'Guess')], ['bulls', 'A'], ['cows', 'B']]) {
        const label = document.createElement('label'); label.textContent = title;
        const field = document.createElement('input'); field.type = 'text'; field.inputMode = 'numeric'; field.autocomplete = 'off'; field.spellcheck = false; field.dataset.historyField = key; field.value = row[key];
        field.setAttribute('aria-label', text(`第 ${index + 1} 行 ${title}`, `Row ${index + 1} ${title}`)); field.size = key === 'guess' ? 6 : 2;
        field.addEventListener('input', () => { if (disposed || !refreshBeforeEdit()) return; rows[index][key] = field.value; write(); });
        label.append(field); line.append(label);
      }
      line.append(makeButton(text('删除', 'Remove'), () => { if (!refreshBeforeEdit()) return; rows.splice(index, 1); if (!rows.length) rows.push(empty()); render(); write(); }, 'remove'));
      rowsHost.append(line);
    });
  }
  function sync() {
    if (disposed || writing) return true;
    const current = String(getText() ?? '');
    if (current === lastText) return !sourceError;
    lastText = current;
    try { rows = contract.parseBullsHistory(current); if (!rows.length) rows = [empty()]; render(); validate(); return true; }
    catch (error) { rows = []; rowsHost.replaceChildren(); notify(error); return false; }
  }
  function refreshBeforeEdit() {
    if (String(getText() ?? '') === lastText) return true;
    // Programmatic paste/example restoration owns the carrier before a stale row edit.
    sync(); return false;
  }
  actions.append(makeButton(text('增加一行', 'Add row'), () => { if (!refreshBeforeEdit()) return; if (sourceError && !rows.length) return; if (rows.length >= contract.BULLS_HISTORY_MAX_ROWS) { notify(Object.assign(new Error('Use at most 100 history rows.'), { code: 'BULLS_HISTORY_ROWS' })); return; } rows.push(empty()); render(); write(); rowsHost.lastElementChild?.querySelector('input')?.focus(); }, 'add'));
  actions.append(makeButton(text('载入示例', 'Load example'), () => { rows = [{ guess: '0123', bulls: '4', cows: '0' }]; render(); write(); }, 'example'));
  actions.append(makeButton(text('清空历史', 'Clear history'), () => { rows = [empty()]; writing = true; lastText = ''; try { setText(''); } finally { writing = false; } render(); validate(); }, 'clear'));
  actions.append(makeButton(text('从文本刷新', 'Refresh from text'), () => { lastText = null; sync(); }, 'sync'));
  root.append(hint, rowsHost, actions, status);
  root.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); onRun(); } });
  sync();
  return { element: root, sync, prepare() { sync(); if (sourceError) throw Object.assign(new Error(contract.bullsHistoryError(sourceError, locale)), { code: sourceError.code }); contract.validateBullsHistory(rows); return contract.serializeBullsHistory(rows); }, dispose() { disposed = true; root.remove(); } };
  };
  const editor = makeEditor();
  host.append(editor.element);
  return editor;
}

/* ============ 3B. Interactive Game Puzzle Editor (all 28 dCode games across 16 archetypes) ============ */
export async function renderGamePuzzleEditor(host, op, getText, setText, getParams, onParamsChange, onRun, fieldsMap = null) {
  if (op?.inputEditor?.kind !== "game-puzzle") return null;
  const contract = await engine.views.special.loadGamePuzzles();
  const spec = contract.gamePuzzleDeclaration(op);
  if (!spec) return null;

  const locale = L("zh", "en");
  const isFieldCarrier = (spec.game === "letterboxed" || spec.game === "set") && fieldsMap && fieldsMap.size > 0;
  let state = contract.createBlankState(spec);
  let exampleIdx = 0;
  let cwWallMode = false;
  let regionMode = "clue";
  let regionBrush = spec.game === "tectonic" ? "0" : "A";
  let kakuroSel = { r: 0, c: 2 };
  let chessBrush = "P";
  let setDraft = { count: "1", color: "R", shape: "S", shading: "S" };
  let writing = false;
  let lastCarrier = null;
  let lastFieldSnap = "";
  let carrierError = null;
  let disposed = false;

  const PRESETS = ["R", "G", "B", "Y", "O", "P", "C", "W"];
  const splitWords = (txt, upper = false) => String(txt || "")
    .split(/[\r\n,;]+/).map((s) => s.trim()).filter(Boolean).map((s) => (upper ? s.toUpperCase() : s.toLowerCase()));
  const resizeCells = (cells, rows, cols, fill) => Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (cells[r] && cells[r][c] !== undefined ? cells[r][c] : fill)));

  const fs = el("fieldset", { "data-game-puzzle": spec.game, "data-archetype": spec.archetype },
    el("legend", null, L(`交互式谜题输入（${op.name || spec.game}）`, `Interactive Puzzle (${op.name || spec.game})`)),
  );
  const stage = el("div");
  const statusOut = el("output", { role: "status", "aria-live": "polite" });

  const readFieldSnap = () => {
    if (!isFieldCarrier) return "";
    if (spec.game === "set") {
      return (op.fields || []).map((f) => (fieldsMap.get(f.key)?.value || "").trim()).filter(Boolean).join(" ").trim();
    }
    return (spec.sideOrder || ["top", "left", "right", "bottom"]).map((k) => (fieldsMap.get(k)?.value || "").trim()).join(" ").trim();
  };

  const notify = (msg, err = false) => {
    statusOut.textContent = msg;
    statusOut.dataset.valid = String(!err);
  };

  const syncCenter = () => {
    const cur = getParams ? (getParams() || {}) : {};
    const patch = {};
    if (spec.game === "spellingbee" && /^[A-ZÀ-Ÿ]$/.test(state.center || "")) {
      const want = state.center.toLowerCase();
      if (String(cur.center || "").toLowerCase() !== want) patch.center = want;
    } else if (spec.game === "sudoku-regions-e2" && Array.isArray(state.regions)) {
      const want = state.regions.map((r) => r.join("")).join("\n");
      if (String(cur.regions || "") !== want) patch.regions = want;
    } else if (spec.game === "hanoi") {
      if (String(cur.n ?? "") !== String(state.discs)) patch.n = String(state.discs);
      if (String(cur.from ?? "") !== String(state.from)) patch.from = state.from;
      if (String(cur.to ?? "") !== String(state.to)) patch.to = state.to;
    } else if (spec.game === "kakuro-combo") {
      if (String(cur.sum ?? "") !== String(state.sum)) patch.sum = String(state.sum);
      if (String(cur.len ?? "") !== String(state.len)) patch.len = String(state.len);
      const excl = (state.excluded || []).join("");
      if (String(cur.excl ?? "") !== excl) patch.excl = excl;
    } else if (spec.game === "pendu") {
      const pat = (state.cells || []).map((c) => c || ".").join("");
      if (String(cur.pat ?? "") !== pat) patch.pat = pat;
    } else if (spec.game === "scrabble") {
      const rack = (state.tiles || []).join("");
      if (String(cur.rack ?? "") !== rack) patch.rack = rack;
    } else if (spec.game === "longest") {
      const letters = (state.tiles || []).join("");
      if (String(cur.letters ?? "") !== letters) patch.letters = letters;
    }
    if (Object.keys(patch).length) onParamsChange?.(patch);
  };

  const writeCarrier = (text) => {
    writing = true;
    lastCarrier = text;
    carrierError = null;
    try {
      setText(text);
      if (isFieldCarrier) {
        if (spec.game === "letterboxed") {
          for (const side of ["top", "left", "right", "bottom"]) {
            const ta = fieldsMap.get(side);
            if (ta) ta.value = (state.sides[side] || []).join("").toLowerCase();
          }
        } else if (spec.game === "set") {
          const cards = Array.isArray(state.cards) ? state.cards : [];
          (op.fields || []).forEach((f, idx) => {
            const ta = fieldsMap.get(f.key);
            if (ta) {
              const c = cards[idx];
              ta.value = c ? `${c.count}${c.color}${c.shape}${c.shading}` : "";
            }
          });
        }
        lastFieldSnap = readFieldSnap();
      }
    } finally {
      writing = false;
    }
  };

  const commit = ({ write = true, silent = false } = {}) => {
    if (disposed) return null;
    try {
      syncCenter();
      const p = getParams ? getParams() : {};
      contract.validateState(spec, state, p);
      const text = contract.serializeText(spec, state, p);
      if (write) writeCarrier(text);
      if (!silent) notify(L("盘面有效，可直接求解。", "Puzzle is ready to solve."), false);
      return text;
    } catch (e) {
      notify(L("请检查输入：", "Check puzzle: ") + contract.puzzleError(e, locale), true);
      return null;
    }
  };

  const makeSelect = (labelText, vals, cur, onCh) => {
    const sel = el("select", { onchange: () => onCh(sel.value) },
      ...vals.map((v) => el("option", { value: String(v), selected: String(v) === String(cur) }, String(v))),
    );
    return el("label", null, labelText, " ", sel);
  };

  const makeWordsBox = (upper, required) => {
    const ta = el("textarea", {
      rows: required ? "3" : "2",
      spellcheck: "false",
      value: (state.words || []).join("\n"),
      oninput: () => { state.words = splitWords(ta.value, upper); commit(); },
    });
    if (required) {
      return el("div", null, el("label", null, L("词表（换行或逗号分隔）：", "Word list:"), ta));
    }
    return el("details", { open: state.words.length > 0 ? true : null },
      el("summary", null, L("自定义词典（可选）", "Custom dictionary (optional)")),
      ta,
    );
  };

  const render = () => {
    stage.replaceChildren();
    if (spec.archetype === "grid" || spec.archetype === "grid-wordlist") {
      const rowVals = Array.isArray(spec.allowedSizes) ? spec.allowedSizes : Array.from({ length: spec.maxRows - spec.minRows + 1 }, (_, i) => spec.minRows + i);
      const colVals = Array.isArray(spec.allowedSizes) ? spec.allowedSizes : Array.from({ length: spec.maxCols - spec.minCols + 1 }, (_, i) => spec.minCols + i);
      const fill = spec.game === "fillapix-e2" ? "0" : (spec.game === "boggle" || spec.game === "wordsearch" ? "A" : ".");
      const resize = (nr, nc) => {
        let r = Number(nr), c = spec.squareOnly ? Number(nr) : Number(nc);
        if (r * c > spec.maxCells) c = Math.max(spec.minCols, Math.floor(spec.maxCells / r));
        state.rows = r; state.cols = c;
        state.cells = resizeCells(state.cells, r, c, fill);
        render(); commit();
      };
      const bar = spec.squareOnly
        ? el("div", { class: "min-row" }, makeSelect(L("阶数 N×N：", "Size N×N:"), rowVals, state.rows, (v) => resize(v, v)))
        : el("div", { class: "min-row" },
          makeSelect(L("行：", "Rows:"), rowVals, state.rows, (v) => resize(v, state.cols)),
          makeSelect(L("列：", "Cols:"), colVals, state.cols, (v) => resize(state.rows, v)),
        );
      if (spec.game === "crossword") {
        bar.append(makeSelect(L("模式：", "Mode:"), [L("字母", "letter"), L("黑格#", "wall")], cwWallMode ? L("黑格#", "wall") : L("字母", "letter"), (v) => {
          cwWallMode = v === L("黑格#", "wall"); render();
        }));
      }
      const isBtn = spec.game === "minesweeper" || spec.game === "fillapix" || spec.game === "fillapix-e2" || (spec.game === "crossword" && cwWallMode);
      const grid = el("div", {
        class: "min-game-grid",
        style: { gridTemplateColumns: `repeat(${state.cols}, minmax(2.1rem, 2.5rem))` },
      });
      for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
        const v = state.cells[r][c];
        if (isBtn) {
          grid.append(el("button", {
            type: "button",
            class: "min-game-cell",
            "data-cell": `${r},${c}`,
            onclick: () => { state = contract.cycleGridCell(spec, state, r, c); render(); commit(); },
          }, v === "." ? "·" : v));
        } else {
          const inp = el("input", {
            type: "text",
            class: "min-game-cell",
            maxlength: "1",
            value: (spec.game === "crossword" || spec.game === "sudoku-n") && v === "." ? "" : v,
            oninput: () => {
              const raw = inp.value.trim().toUpperCase();
              if (spec.game === "crossword") state.cells[r][c] = raw === "#" ? "#" : (/^[A-Z]$/.test(raw) ? raw : ".");
              else if (spec.game === "sudoku-n") state.cells[r][c] = /^[1-9A-G]$/.test(raw.slice(-1)) ? raw.slice(-1) : ".";
              else state.cells[r][c] = raw.slice(-1);
              inp.value = (spec.game === "crossword" || spec.game === "sudoku-n") && state.cells[r][c] === "." ? "" : state.cells[r][c];
              commit();
            },
          });
          grid.append(inp);
        }
      }
      stage.append(bar, grid);
      if (spec.game === "boggle") stage.append(makeWordsBox(false, false));
      if (spec.game === "wordsearch" || spec.game === "crossword") stage.append(makeWordsBox(true, true));
    } else if (spec.archetype === "tile-feedback") {
      const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
      const bar = el("div", { class: "min-row" },
        makeSelect(L("词长：", "Length:"), lens, state.length, (v) => {
          const n = Number(v);
          state.length = n;
          state.rows = state.rows.map((row) => ({
            guess: (spec.game === "motus" && state.firstLetter ? state.firstLetter + row.guess.slice(1) : row.guess).padEnd(n, "a").slice(0, n),
            feedback: Array.from({ length: n }, (_, i) => row.feedback[i] || (spec.game === "motus" && i === 0 ? "correct" : "absent")),
          }));
          render(); commit();
        }),
      );
      if (spec.game === "motus") {
        const fl = el("input", {
          type: "text", maxlength: "1", size: "2", value: (state.firstLetter || "").toUpperCase(),
          oninput: () => { state.firstLetter = fl.value.trim().toLowerCase().slice(-1); fl.value = state.firstLetter.toUpperCase(); commit(); },
        });
        bar.append(el("label", null, L("首字母：", "Start:"), " ", fl));
      }
      bar.append(el("button", {
        type: "button",
        disabled: state.rows.length >= spec.maxRows,
        onclick: () => {
          const first = spec.game === "motus" ? (state.firstLetter || "a") : "a";
          state.rows.push({
            guess: spec.game === "motus" ? first + "a".repeat(state.length - 1) : "a".repeat(state.length),
            feedback: Array.from({ length: state.length }, (_, i) => (spec.game === "motus" && i === 0 ? "correct" : "absent")),
          });
          render(); commit();
        },
      }, L("增加一行", "Add row")));
      const rowsBox = el("div", { class: "min-puzzle-rows" });
      state.rows.forEach((row, rIdx) => {
        const rEl = el("div", { class: "min-puzzle-row" });
        const chars = [...row.guess.padEnd(state.length, " ")].slice(0, state.length);
        for (let cIdx = 0; cIdx < state.length; cIdx++) {
          const fb = row.feedback[cIdx] || "absent";
          const inp = el("input", {
            type: "text", maxlength: "1", value: chars[cIdx] === " " ? "" : chars[cIdx].toUpperCase(),
            oninput: () => {
              const ch = inp.value.trim().toLowerCase().slice(-1);
              const arr = [...row.guess.padEnd(state.length, " ")].slice(0, state.length);
              arr[cIdx] = ch || " ";
              row.guess = arr.join("").trimEnd();
              inp.value = ch.toUpperCase();
              commit();
            },
          });
          const btn = el("button", {
            type: "button",
            "data-tile-state": `${rIdx},${cIdx}`,
            onclick: () => { state = contract.cycleGridCell(spec, state, rIdx, cIdx); render(); commit(); },
          }, fb === "correct" ? "G" : fb === "present" ? "Y" : "·");
          rEl.append(el("div", { class: "min-puzzle-tile" }, inp, btn));
        }
        rEl.append(el("button", {
          type: "button", disabled: state.rows.length <= 1,
          onclick: () => { state.rows.splice(rIdx, 1); render(); commit(); },
        }, L("删除", "Remove")));
        rowsBox.append(rEl);
      });
      stage.append(bar, rowsBox);
      if (spec.game === "motus") stage.append(makeWordsBox(false, false));
    } else if (spec.archetype === "peg-history") {
      const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
      const bar = el("div", { class: "min-row" },
        makeSelect(L("长度：", "Length:"), lens, state.length, (v) => {
          const n = Number(v);
          state.length = n;
          state.rows = state.rows.map((r) => {
            const black = Math.min(r.black, n);
            return { guess: Array.from({ length: n }, (_, i) => r.guess[i] || state.alphabet[0]), black, white: Math.min(r.white, n - black) };
          });
          render(); commit();
        }),
        el("button", {
          type: "button", disabled: state.rows.length >= spec.maxRows,
          onclick: () => { state.rows.push({ guess: Array.from({ length: state.length }, () => state.alphabet[0]), black: 0, white: 0 }); render(); commit(); },
        }, L("增加一行", "Add row")),
      );
      const pal = el("div", { class: "min-row" }, el("small", null, L("颜色：", "Colors:")));
      for (const sym of [...new Set([...PRESETS, ...state.alphabet])]) {
        const on = state.alphabet.includes(sym);
        pal.append(el("button", {
          type: "button", "aria-pressed": String(on),
          onclick: () => {
            if (on) {
              if (state.alphabet.length <= spec.minColors) return;
              state.alphabet = state.alphabet.filter((c) => c !== sym);
              state.rows.forEach((r) => { r.guess = r.guess.map((c) => (c === sym ? state.alphabet[0] : c)); });
            } else {
              if (state.alphabet.length >= spec.maxColors) return;
              state.alphabet = [...state.alphabet, sym];
            }
            render(); commit();
          },
        }, on ? `[${sym}]` : sym));
      }
      const rowsBox = el("div", { class: "min-puzzle-rows" });
      state.rows.forEach((row, rIdx) => {
        const rEl = el("div", { class: "min-puzzle-row" });
        row.guess.forEach((peg, cIdx) => {
          rEl.append(el("button", {
            type: "button", "data-peg-pos": `${rIdx},${cIdx}`,
            onclick: () => {
              const i = state.alphabet.indexOf(peg);
              row.guess[cIdx] = state.alphabet[(i + 1) % state.alphabet.length];
              render(); commit();
            },
          }, peg));
        });
        const step = (tag, key, maxFn) => el("span", { class: "min-row" },
          el("button", { type: "button", disabled: row[key] <= 0, onclick: () => { row[key]--; render(); commit(); } }, "-"),
          el("code", null, `${tag}:${row[key]}`),
          el("button", { type: "button", disabled: row[key] >= maxFn(), onclick: () => { row[key]++; render(); commit(); } }, "+"),
        );
        rEl.append(
          step("B", "black", () => state.length - row.white),
          step("W", "white", () => state.length - row.black),
          el("button", { type: "button", disabled: state.rows.length <= 1, onclick: () => { state.rows.splice(rIdx, 1); render(); commit(); } }, L("删除", "Remove")),
        );
        rowsBox.append(rEl);
      });
      stage.append(bar, pal, rowsBox);
    } else if (spec.archetype === "honeycomb-7") {
      const makeHex = (val, isCenter, idx) => {
        const inp = el("input", {
          type: "text", class: "min-puzzle-hex", maxlength: "1", value: val || "",
          "aria-label": isCenter ? L("中心字母", "Center") : L(`外圈 ${idx + 1}`, `Outer ${idx + 1}`),
          oninput: () => {
            const ch = inp.value.trim().toUpperCase().slice(-1);
            if (isCenter) state.center = ch; else state.outer[idx] = ch;
            inp.value = ch;
            commit();
          },
        });
        return isCenter ? el("strong", null, "[", inp, "]") : inp;
      };
      const hive = el("div", { class: "min-puzzle-hive" },
        el("div", { class: "min-puzzle-hive-row" }, makeHex(state.outer[0], false, 0), makeHex(state.outer[1], false, 1)),
        el("div", { class: "min-puzzle-hive-row" }, makeHex(state.outer[5], false, 5), makeHex(state.center, true, -1), makeHex(state.outer[2], false, 2)),
        el("div", { class: "min-puzzle-hive-row" }, makeHex(state.outer[4], false, 4), makeHex(state.outer[3], false, 3)),
      );
      stage.append(
        el("div", { class: "min-row" }, el("button", { type: "button", onclick: () => { state.outer = [state.outer[5], ...state.outer.slice(0, 5)]; render(); commit(); } }, L("旋转外圈", "Rotate outer"))),
        hive,
        makeWordsBox(false, false),
      );
    } else if (spec.archetype === "letterbox-square") {
      const makeBox = (side, idx) => {
        const inp = el("input", {
          type: "text", class: "min-game-cell", maxlength: "1", value: state.sides[side][idx] || "",
          "aria-label": `${side} ${idx + 1}`,
          oninput: () => {
            const ch = inp.value.trim().toUpperCase().slice(-1);
            state.sides[side][idx] = ch;
            inp.value = ch;
            commit();
          },
        });
        return inp;
      };
      stage.append(
        el("div", { class: "min-puzzle-lb" },
          el("div", { class: "min-puzzle-lb-edge" }, makeBox("top", 0), makeBox("top", 1), makeBox("top", 2)),
          el("div", { class: "min-puzzle-lb-mid" },
            el("div", { class: "min-puzzle-lb-edge is-vert" }, makeBox("left", 0), makeBox("left", 1), makeBox("left", 2)),
            el("div", { class: "min-puzzle-lb-center" }, "3×4"),
            el("div", { class: "min-puzzle-lb-edge is-vert" }, makeBox("right", 0), makeBox("right", 1), makeBox("right", 2)),
          ),
          el("div", { class: "min-puzzle-lb-edge" }, makeBox("bottom", 0), makeBox("bottom", 1), makeBox("bottom", 2)),
        ),
        makeWordsBox(false, false),
      );
    } else if (spec.archetype === "region-grid") {
      const sizes = Array.from({ length: spec.maxSize - spec.minSize + 1 }, (_, i) => spec.minSize + i);
      const palette = spec.game === "tectonic"
        ? Array.from({ length: Math.min(20, state.size * 2) }, (_, i) => (i < 10 ? String(i) : String.fromCharCode(55 + i)))
        : Array.from({ length: state.size }, (_, i) => String.fromCharCode(65 + i));
      if (!palette.includes(regionBrush)) regionBrush = palette[0];
      const bar = el("div", { class: "min-row" },
        makeSelect(L("阶数：", "Size:"), sizes, state.size, (v) => {
          const n = Number(v);
          state.size = n;
          state.regions = resizeCells(state.regions, n, n, spec.game === "tectonic" ? "0" : "A");
          state.clues = resizeCells(state.clues, n, n, ".");
          render(); commit();
        }),
        makeSelect(L("模式：", "Mode:"), [L("填数字", "clue"), L("绘区域", "region")], regionMode === "region" ? L("绘区域", "region") : L("填数字", "clue"), (v) => {
          regionMode = v === L("绘区域", "region") ? "region" : "clue"; render();
        }),
      );
      const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${state.size}, minmax(2.4rem, 2.8rem))` } });
      for (let r = 0; r < state.size; r++) for (let c = 0; c < state.size; c++) {
        const reg = state.regions[r][c], clue = state.clues[r][c];
        if (regionMode === "region") {
          grid.append(el("button", {
            type: "button", class: "min-game-cell", "data-cell": `${r},${c}`,
            onclick: () => { state.regions[r][c] = regionBrush; render(); commit(); },
          }, `${reg}:${clue === "." ? "·" : clue}`));
        } else {
          const inp = el("input", {
            type: "text", class: "min-game-cell", maxlength: "1", placeholder: reg,
            value: clue === "." ? "" : clue,
            oninput: () => {
              const raw = inp.value.trim().toUpperCase().slice(-1);
              const ok = spec.game === "tectonic" ? /^[1-9]$/.test(raw) : /^[1-9A-G]$/.test(raw);
              state.clues[r][c] = ok ? raw : ".";
              inp.value = ok ? raw : "";
              commit();
            },
          });
          grid.append(inp);
        }
      }
      stage.append(bar);
      if (regionMode === "region") {
        stage.append(el("div", { class: "min-row" },
          el("small", null, L("区域笔刷：", "Brush:")),
          ...palette.map((id) => el("button", { type: "button", "aria-pressed": String(regionBrush === id), onclick: () => { regionBrush = id; render(); } }, id)),
        ));
      }
      stage.append(grid);
    } else if (spec.archetype === "kakuro-grid") {
      const sizes = Array.from({ length: Math.min(12, spec.maxRows) - spec.minRows + 1 }, (_, i) => spec.minRows + i);
      const resize = (nr, nc) => {
        state.rows = Number(nr); state.cols = Number(nc);
        state.cells = resizeCells(state.cells, state.rows, state.cols, "#");
        kakuroSel = { r: Math.min(kakuroSel.r, state.rows - 1), c: Math.min(kakuroSel.c, state.cols - 1) };
        render(); commit();
      };
      const sr = Math.min(kakuroSel.r, state.rows - 1), sc = Math.min(kakuroSel.c, state.cols - 1);
      const cur = state.cells[sr][sc];
      const kind = cur === "#" ? "wall" : (typeof cur === "object" && cur ? "clue" : "play");
      const bar = el("div", { class: "min-row" },
        makeSelect(L("行：", "Rows:"), sizes, state.rows, (v) => resize(v, state.cols)),
        makeSelect(L("列：", "Cols:"), sizes, state.cols, (v) => resize(state.rows, v)),
        el("small", null, `(${sr + 1},${sc + 1})`),
        el("button", { type: "button", "aria-pressed": String(kind === "wall"), onclick: () => { state.cells[sr][sc] = "#"; render(); commit(); } }, "#"),
        el("button", { type: "button", "aria-pressed": String(kind === "play"), onclick: () => { state.cells[sr][sc] = "."; render(); commit(); } }, "·"),
        el("button", { type: "button", "aria-pressed": String(kind === "clue"), onclick: () => { state.cells[sr][sc] = typeof cur === "object" && cur ? cur : { down: 3, across: null }; render(); commit(); } }, "D\\A"),
      );
      if (kind === "clue") {
        const mkSum = (f, lbl) => {
          const inp = el("input", { type: "text", inputmode: "numeric", size: "3", value: cur[f] == null ? "" : String(cur[f]), oninput: () => { const n = parseInt(inp.value.replace(/\D/g, ""), 10); cur[f] = n >= 1 && n <= 45 ? n : null; commit(); } });
          return el("label", null, lbl, inp);
        };
        bar.append(mkSum("down", "D:"), mkSum("across", "A:"));
      }
      const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${state.cols}, minmax(2.5rem, 3rem))` } });
      for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
        const cell = state.cells[r][c];
        const lbl = cell === "#" ? "#" : (typeof cell === "object" && cell ? `${cell.down ?? ""}↘${cell.across ?? ""}` : "·");
        grid.append(el("button", { type: "button", class: "min-game-cell", "aria-pressed": String(r === sr && c === sc), "data-cell": `${r},${c}`, onclick: () => { kakuroSel = { r, c }; render(); } }, lbl));
      }
      stage.append(bar, grid);
    } else if (spec.archetype === "hex-grid-wordlist") {
      const rVals = Array.from({ length: spec.maxRows - spec.minRows + 1 }, (_, i) => spec.minRows + i);
      const cVals = Array.from({ length: spec.maxCols - spec.minCols + 1 }, (_, i) => spec.minCols + i);
      const resize = (nr, nc) => { state.rows = Number(nr); state.cols = Number(nc); state.cells = resizeCells(state.cells, state.rows, state.cols, "A"); render(); commit(); };
      const bar = el("div", { class: "min-row" },
        makeSelect(L("行：", "Rows:"), rVals, state.rows, (v) => resize(v, state.cols)),
        makeSelect(L("列：", "Cols:"), cVals, state.cols, (v) => resize(state.rows, v)),
      );
      const wrap = el("div", { class: "min-puzzle-hexgrid" });
      for (let r = 0; r < state.rows; r++) {
        const row = el("div", { class: "min-puzzle-hexgrid-row" + (r % 2 === 1 ? " is-odd" : "") });
        for (let c = 0; c < state.cols; c++) {
          const inp = el("input", {
            type: "text", class: "min-game-cell", maxlength: "1", value: state.cells[r][c] || "",
            oninput: () => { const ch = inp.value.trim().toUpperCase().slice(-1); if (ch) { state.cells[r][c] = ch; inp.value = ch; commit(); } },
          });
          row.append(inp);
        }
        wrap.append(row);
      }
      stage.append(bar, wrap, makeWordsBox(false, true));
    } else if (spec.archetype === "chessboard") {
      const mode = String((getParams ? getParams()?.mode : "") || "fen").toLowerCase();
      if (mode === "uci" || mode === "san") {
        const inp = el("input", { type: "text", value: state.moveText || "", oninput: () => { state.moveText = inp.value; commit(); } });
        stage.append(el("label", null, mode.toUpperCase() + ": ", inp));
      } else {
        const G = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙", k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟", "": "·" };
        const pal = el("div", { class: "min-row" },
          ...["K", "Q", "R", "B", "N", "P", "k", "q", "r", "b", "n", "p", ""].map((p) =>
            el("button", { type: "button", "aria-pressed": String(chessBrush === p), onclick: () => { chessBrush = p; render(); } }, p ? `${G[p]}${p}` : L("清", "Clr"))),
        );
        const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: "repeat(8, minmax(2rem, 2.3rem))" } });
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const piece = state.board[r][c] || "";
          grid.append(el("button", {
            type: "button", class: "min-game-cell", "data-cell": `${r},${c}`,
            onclick: () => { state.board[r][c] = state.board[r][c] === chessBrush ? "" : chessBrush; render(); commit(); },
          }, piece ? G[piece] : "·"));
        }
        const meta = el("div", { class: "min-row" },
          makeSelect(L("行棋：", "Turn:"), ["w", "b"], state.turn, (v) => { state.turn = v; commit(); }),
          ...["K", "Q", "k", "q"].map((f) => el("button", {
            type: "button", "aria-pressed": String(state.castling.includes(f)),
            onclick: () => {
              const s = new Set(state.castling === "-" ? [] : [...state.castling]);
              if (s.has(f)) s.delete(f); else s.add(f);
              state.castling = ["K", "Q", "k", "q"].filter((x) => s.has(x)).join("") || "-";
              render(); commit();
            },
          }, `O-O ${f}`)),
        );
        stage.append(pal, grid, meta);
      }
    } else if (spec.archetype === "set-cards") {
      const attrs = [
        ["count", L("数", "Cnt"), ["1", "2", "3"]],
        ["color", L("色", "Clr"), ["R", "G", "P"]],
        ["shape", L("形", "Shp"), ["S", "D", "O"]],
        ["shading", L("填", "Shd"), ["S", "H", "E"]],
      ];
      for (const [k, lbl, vals] of attrs) {
        stage.append(el("div", { class: "min-row" },
          el("small", null, lbl + ":"),
          ...vals.map((v) => el("button", { type: "button", "aria-pressed": String(setDraft[k] === v), onclick: () => { setDraft[k] = v; render(); } }, v)),
        ));
      }
      stage.append(
        el("div", { class: "min-row" },
          el("button", {
            type: "button", disabled: state.cards.length >= spec.maxCards,
            onclick: () => { state.cards.push({ ...setDraft }); render(); commit(); },
          }, L(`+ 添加牌 ${setDraft.count}${setDraft.color}${setDraft.shape}${setDraft.shading} (${state.cards.length}/20)`, `+ Add ${setDraft.count}${setDraft.color}${setDraft.shape}${setDraft.shading} (${state.cards.length}/20)`)),
        ),
        el("div", { class: "min-row" },
          ...state.cards.map((c, i) => {
            const code = `${c.count}${c.color}${c.shape}${c.shading}`;
            return el("button", {
              type: "button", disabled: state.cards.length <= spec.minCards,
              onclick: () => { state.cards.splice(i, 1); render(); commit(); },
            }, `${code} ×`);
          }),
        ),
      );
    } else if (spec.archetype === "count-history") {
      const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
      stage.append(
        el("div", { class: "min-row" },
          makeSelect(L("词长：", "Len:"), lens, state.length, (v) => {
            state.length = Number(v);
            state.rows = state.rows.map((r) => ({ guess: (r.guess || "").padEnd(state.length, "a").slice(0, state.length), count: Math.min(r.count, state.length) }));
            render(); commit();
          }),
          el("button", { type: "button", onclick: () => { state.rows.push({ guess: "a".repeat(state.length), count: 0 }); render(); commit(); } }, L("增加一行", "Add row")),
        ),
        ...state.rows.map((row, idx) => {
          const inp = el("input", { type: "text", size: "10", maxlength: String(state.length), value: row.guess, oninput: () => { state.rows[idx].guess = inp.value.trim().toLowerCase(); commit(); } });
          return el("div", { class: "min-row" },
            inp,
            el("button", { type: "button", onclick: () => { if (row.count > 0) { state.rows[idx].count--; render(); commit(); } } }, "−"),
            el("span", null, `${L("同", "C")}:${row.count}`),
            el("button", { type: "button", onclick: () => { if (row.count < state.length) { state.rows[idx].count++; render(); commit(); } } }, "+"),
            state.rows.length > 1 ? el("button", { type: "button", onclick: () => { state.rows.splice(idx, 1); render(); commit(); } }, L("删", "Del")) : null,
          );
        }),
        makeWordsBox(false, false),
      );
    } else if (spec.archetype === "equation-builder") {
      const uniq = contract.countCryptarithmUniqueLetters ? contract.countCryptarithmUniqueLetters(state) : 0;
      const badge = el("small", null, L(`不同字母：${uniq}/${spec.maxUniqueLetters}`, `Unique: ${uniq}/${spec.maxUniqueLetters}`));
      stage.append(
        el("div", { class: "min-row" },
          makeSelect(L("运算：", "Op:"), spec.operators || ["+", "-"], state.operator, (v) => { state.operator = v; commit(); }),
          el("button", { type: "button", disabled: state.terms.length >= spec.maxTerms, onclick: () => { state.terms.push("A"); render(); commit(); } }, L("+ 项", "+ Term")),
          badge,
        ),
        el("div", { class: "min-row" },
          ...state.terms.flatMap((t, idx) => {
            const inp = el("input", {
              type: "text", size: "8", value: t,
              oninput: () => { state.terms[idx] = inp.value.replace(/[^a-zA-Z]/g, "").toUpperCase(); inp.value = state.terms[idx]; commit(); },
            });
            const parts = idx > 0 ? [el("strong", null, state.operator), inp] : [inp];
            if (state.terms.length > spec.minTerms) parts.push(el("button", { type: "button", onclick: () => { state.terms.splice(idx, 1); render(); commit(); } }, "×"));
            return parts;
          }),
          el("strong", null, "="),
          (() => {
            const rInp = el("input", {
              type: "text", size: "8", value: state.result,
              oninput: () => { state.result = rInp.value.replace(/[^a-zA-Z]/g, "").toUpperCase(); rInp.value = state.result; commit(); },
            });
            return rInp;
          })(),
        ),
      );
    } else if (spec.archetype === "hanoi-pegs") {
      stage.append(
        el("div", { class: "min-row" },
          el("button", { type: "button", disabled: state.discs <= spec.minDiscs, onclick: () => { state.discs--; render(); commit(); } }, "−"),
          el("span", null, L(`盘数：${state.discs}`, `Discs: ${state.discs}`)),
          el("button", { type: "button", disabled: state.discs >= spec.maxDiscs, onclick: () => { state.discs++; render(); commit(); } }, "+"),
        ),
        el("div", { class: "min-row" },
          el("small", null, L("起：", "From:")),
          ...spec.pegs.map((p) => el("button", { type: "button", "aria-pressed": String(state.from === p), onclick: () => { state.from = p; if (state.to === p) state.to = spec.pegs.find((x) => x !== p); render(); commit(); } }, p)),
          el("small", null, L("终：", "To:")),
          ...spec.pegs.map((p) => el("button", { type: "button", "aria-pressed": String(state.to === p), onclick: () => { state.to = p; if (state.from === p) state.from = spec.pegs.find((x) => x !== p); render(); commit(); } }, p)),
        ),
      );
    } else if (spec.archetype === "kakuro-pad") {
      stage.append(
        el("div", { class: "min-row" },
          el("button", { type: "button", disabled: state.sum <= spec.minSum, onclick: () => { state.sum--; render(); commit(); } }, "−"),
          el("span", null, L(`和：${state.sum}`, `Sum: ${state.sum}`)),
          el("button", { type: "button", disabled: state.sum >= spec.maxSum, onclick: () => { state.sum++; render(); commit(); } }, "+"),
          el("button", { type: "button", disabled: state.len <= spec.minLen, onclick: () => { state.len--; render(); commit(); } }, "−"),
          el("span", null, L(`格：${state.len}`, `Len: ${state.len}`)),
          el("button", { type: "button", disabled: state.len >= spec.maxLen, onclick: () => { state.len++; render(); commit(); } }, "+"),
        ),
        el("div", { class: "min-row" },
          el("small", null, L("排除：", "Exclude:")),
          ...spec.digits.map((d) => {
            const ex = state.excluded.includes(d);
            return el("button", {
              type: "button", class: ex ? "min-digit-excl" : "", "aria-pressed": String(ex),
              onclick: () => { state.excluded = ex ? state.excluded.filter((x) => x !== d) : [...state.excluded, d].sort((a, b) => a - b); render(); commit(); },
            }, String(d));
          }),
        ),
      );
    } else if (spec.archetype === "pattern-slots") {
      stage.append(
        el("div", { class: "min-row" },
          el("button", { type: "button", disabled: state.cells.length <= spec.minLength, onclick: () => { state.cells.pop(); render(); commit(); } }, "−"),
          el("span", null, L(`词长：${state.cells.length}`, `Len: ${state.cells.length}`)),
          el("button", { type: "button", disabled: state.cells.length >= spec.maxLength, onclick: () => { state.cells.push(""); render(); commit(); } }, "+"),
        ),
        el("div", { class: "min-row" },
          ...state.cells.map((ch, idx) => {
            const inp = el("input", {
              type: "text", class: "min-game-cell", maxlength: "1", placeholder: "·", value: ch ? ch.toUpperCase() : "",
              oninput: () => { const v = inp.value.trim().toLowerCase().slice(-1); state.cells[idx] = v === "." || v === "_" ? "" : v; inp.value = state.cells[idx].toUpperCase(); commit(); },
            });
            return inp;
          }),
        ),
      );
    } else if (spec.archetype === "letter-rack") {
      const inp = el("input", {
        type: "text", size: "16", maxlength: String(spec.maxTiles), value: state.tiles.join(""),
        oninput: () => { state.tiles = [...inp.value.toLowerCase().replace(/\s+/g, "")].slice(0, spec.maxTiles); commit(); },
      });
      const row = el("div", { class: "min-row" }, el("label", null, L("字母架：", "Rack:"), inp));
      if (spec.allowWildcards) {
        row.append(el("button", {
          type: "button",
          onclick: () => {
            if (state.tiles.length < spec.maxTiles && state.tiles.filter((t) => t === "?").length < (spec.maxWildcards || 2)) {
              state.tiles.push("?"); render(); commit();
            }
          },
        }, "+?"));
      }
      stage.append(row);
      if (spec.supportsLengths) {
        const lInp = el("input", {
          type: "text", size: "10", placeholder: "4,5", value: (state.lengths || []).join(","),
          oninput: () => { state.lengths = lInp.value.split(/[\s,;]+/).map((x) => parseInt(x, 10)).filter((n) => n >= 2 && n <= 15); commit(); },
        });
        stage.append(el("div", { class: "min-row" }, el("label", null, L("词长：", "Lengths:"), lInp)));
      }
      if (spec.supportsWords) stage.append(makeWordsBox(false, false));
    } else if (spec.archetype === "card-picker") {
      const SUITS = spec.suits || ["S", "H", "D", "C"];
      const SYMS = spec.suitSymbols || { S: "♠", H: "♥", D: "♦", C: "♣" };
      const RANKS = spec.ranks || ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
      const mat = el("div", { class: "min-puzzle-card-matrix" },
        ...SUITS.map((s) => el("div", { class: "min-row" },
          ...RANKS.map((r) => el("button", {
            type: "button", "aria-pressed": String(!state.query && state.suit === s && state.rank === r),
            onclick: () => { state.rank = r; state.suit = s; state.query = ""; render(); commit(); },
          }, `${r}${SYMS[s]}`)),
        )),
      );
      const qInp = el("input", {
        type: "text", size: "22", placeholder: "Lahire / Q♥", value: state.query || "",
        oninput: () => { state.query = qInp.value.trim(); if (state.query) { state.rank = ""; state.suit = ""; } commit(); },
      });
      stage.append(mat, el("div", { class: "min-row" }, el("label", null, L("牌名查询：", "Query:"), qInp)));
    }
  };

  const importText = (text, { silent = false } = {}) => {
    try {
      const p = getParams ? getParams() : {};
      state = contract.parseText(spec, text, { params: p, center: p?.center });
      carrierError = null;
      render();
      commit({ write: !silent, silent: true });
      if (!silent) notify(L("已导入谜题盘面。", "Puzzle imported."), false);
      return true;
    } catch (e) {
      carrierError = e;
      if (!silent) notify(L("导入失败：", "Import failed: ") + contract.puzzleError(e, locale), true);
      return false;
    }
  };

  const sync = () => {
    if (disposed || writing) return;
    if (isFieldCarrier) {
      const snap = readFieldSnap();
      if (snap === lastFieldSnap) return;
      lastFieldSnap = snap;
      if (snap) importText(snap, { silent: true });
      else carrierError = null;
      return;
    }
    const cur = String(getText() ?? "");
    if (cur === lastCarrier) return;
    lastCarrier = cur;
    if (cur.trim()) importText(cur, { silent: true });
    else carrierError = null;
  };

  const toolbar = el("div", { class: "min-row" },
    el("button", {
      type: "button", "data-puzzle-example": "",
      onclick: () => { state = contract.exampleState(spec, exampleIdx % 2); exampleIdx++; render(); commit(); },
    }, L("载入示例", "Load example")),
    el("button", {
      type: "button", "data-puzzle-clear": "",
      onclick: () => { state = contract.createBlankState(spec); carrierError = null; render(); commit(); },
    }, L("清空", "Clear")),
    el("button", {
      type: "button", "data-puzzle-sync": "",
      onclick: () => { const txt = isFieldCarrier ? readFieldSnap() : String(getText() ?? ""); if (txt.trim()) importText(txt); },
    }, L("从文本刷新", "Import from text")),
  );

  fs.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); onRun?.(); }
  });
  fs.append(toolbar, stage, el("p", null, statusOut));
  host.append(fs);

  const initial = isFieldCarrier ? readFieldSnap() : String(getText() ?? "");
  if (initial.trim()) {
    if (!importText(initial, { silent: true })) { render(); commit({ write: false }); }
  } else {
    render(); commit({ write: false });
  }

  return {
    element: fs,
    spec,
    sync,
    syncParams: () => { if (spec.game === "fillapix" || spec.game === "chess") { render(); commit({ write: false }); } },
    prepare() {
      sync();
      if (carrierError) {
        const msg = contract.puzzleError(carrierError, locale);
        notify(L("请检查输入：", "Check puzzle: ") + msg, true);
        throw Object.assign(new Error(msg), { code: carrierError?.code });
      }
      try {
        const inv = contract.buildInvocation(op, state, getParams ? getParams() : {});
        syncCenter();
        writeCarrier(inv.text);
        return inv;
      } catch (e) {
        const msg = contract.puzzleError(e, locale);
        notify(L("请检查输入：", "Check puzzle: ") + msg, true);
        throw Object.assign(new Error(msg), { code: e?.code });
      }
    },
    dispose() { disposed = true; fs.remove(); },
  };
}

/* ============ 4. StegSolve 42-Transform Interactive Canvas Viewer ============ */
export async function renderStegSolveWorkbench(host) {
  host.replaceChildren(el("h1", null, L("StegSolve · 图像位平面与通道分析", "StegSolve · Image Plane & Channel Analyzer")));
  const ss = await engine.views.special.loadStegSolve();

  let currentImg = null;
  let currentName = "stegsolve";
  let frames = [];
  let frameIdx = 0;
  let txIdx = 0;
  let flipH = false;
  let flipV = false;
  let diffPrev = false;
  const transforms = ss.STEGSOLVE_TRANSFORMS || [];

  const fileInp = el("input", { type: "file", accept: "image/*" });
  const txSel = el("select", null,
    ...transforms.map((t, i) => el("option", { value: String(i) }, `${i + 1}. ${t.label || t.name || t.id}`)),
  );
  const frameSel = el("select", { hidden: true });
  const flipHChk = el("input", { type: "checkbox" });
  const flipVChk = el("input", { type: "checkbox" });
  const diffPrevChk = el("input", { type: "checkbox" });
  const canvas = el("canvas", { style: { maxWidth: "100%", border: "1px solid", display: "block" } });
  const statusOut = el("output", null, L("请上传 PNG / APNG / GIF / BMP / JPG 图片。", "Upload an image (PNG/APNG/GIF/BMP/JPG)."));
  const magicHost = el("div");
  const lsbOut = el("pre");

  const getProcessedFrame = () => {
    const base = frames[frameIdx] || currentImg;
    if (!base) return null;
    let img = base;
    if (diffPrev && frameIdx > 0 && typeof ss.diffFramesRGBA === "function") {
      img = ss.diffFramesRGBA(frames[frameIdx - 1], base, 4);
    }
    if (typeof ss.flipImageRGBA === "function") {
      if (flipH && flipV) img = ss.flipImageRGBA(img, "both");
      else if (flipH) img = ss.flipImageRGBA(img, "horizontal");
      else if (flipV) img = ss.flipImageRGBA(img, "vertical");
    }
    return img;
  };

  const renderPlane = () => {
    const img = getProcessedFrame();
    if (!img) return;
    txIdx = ((txIdx % transforms.length) + transforms.length) % transforms.length;
    txSel.value = String(txIdx);
    const tx = transforms[txIdx];
    try {
      const out = ss.applyStegSolveTransform(img, txIdx);
      canvas.width = out.width;
      canvas.height = out.height;
      const ctx2d = canvas.getContext("2d");
      const imgData = new ImageData(new Uint8ClampedArray(out.rgba || out.data), out.width, out.height);
      ctx2d.putImageData(imgData, 0, 0);
      const flags = [flipH ? "FlipH" : "", flipV ? "FlipV" : "", diffPrev ? "Diff" : ""].filter(Boolean);
      statusOut.textContent = `${out.width}×${out.height} · [${txIdx + 1}/${transforms.length}] ${tx.label || tx.name || tx.id}${frames.length > 1 ? ` · F${frameIdx + 1}/${frames.length}` : ""}${flags.length ? " · " + flags.join("+") : ""}`;
    } catch (e) {
      statusOut.textContent = L("渲染失败：", "Render error: ") + (e?.message || e);
    }
  };

  const loadBytes = async (bytes, name = "image.png", fallbackBlob = null) => {
    currentName = String(name || "image").replace(/\.[^.]+$/, "");
    try {
      const decoded = await ss.decodeImageFrames(bytes);
      const list = Array.isArray(decoded) ? decoded : (Array.isArray(decoded?.frames) ? decoded.frames : []);
      if (!list.length) throw new Error("No frames decoded");
      frames = list;
      currentImg = frames[0];
      frameIdx = 0;
      frameSel.hidden = frames.length <= 1;
      frameSel.replaceChildren(...frames.map((_, i) => el("option", { value: String(i) }, L(`帧 ${i + 1}/${frames.length}`, `Frame ${i + 1}/${frames.length}`))));
      txIdx = 0;
      renderPlane();
    } catch (e) {
      const blob = fallbackBlob || new Blob([bytes]);
      const url = URL.createObjectURL(blob);
      const im = new Image();
      im.onload = () => {
        const tmp = document.createElement("canvas");
        tmp.width = im.naturalWidth;
        tmp.height = im.naturalHeight;
        const c = tmp.getContext("2d");
        c.drawImage(im, 0, 0);
        const d = c.getImageData(0, 0, tmp.width, tmp.height);
        currentImg = { width: tmp.width, height: tmp.height, data: new Uint8ClampedArray(d.data.buffer) };
        frames = [currentImg];
        frameIdx = 0;
        frameSel.hidden = true;
        URL.revokeObjectURL(url);
        renderPlane();
      };
      im.onerror = () => { URL.revokeObjectURL(url); statusOut.textContent = L("图像解码失败：", "Decode failed: ") + (e?.message || e); };
      im.src = url;
    }
  };

  fileInp.addEventListener("change", async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    await loadBytes(bytes, f.name, f);
  });

  txSel.addEventListener("change", () => { txIdx = Number(txSel.value) || 0; renderPlane(); });
  frameSel.addEventListener("change", () => { frameIdx = Number(frameSel.value) || 0; renderPlane(); });
  flipHChk.addEventListener("change", () => { flipH = flipHChk.checked; renderPlane(); });
  flipVChk.addEventListener("change", () => { flipV = flipVChk.checked; renderPlane(); });
  diffPrevChk.addEventListener("change", () => { diffPrev = diffPrevChk.checked; renderPlane(); });

  // Full parity Data Extract controls (6 plane orders + row/column + bit order + embedded magic carve/handoff)
  const chSel = el("select", null,
    el("option", { value: "RGB" }, "RGB"),
    el("option", { value: "RBG" }, "RBG"),
    el("option", { value: "GRB" }, "GRB"),
    el("option", { value: "GBR" }, "GBR"),
    el("option", { value: "BRG" }, "BRG"),
    el("option", { value: "BGR" }, "BGR"),
    el("option", { value: "R" }, "R"),
    el("option", { value: "G" }, "G"),
    el("option", { value: "B" }, "B"),
    el("option", { value: "A" }, "A"),
    el("option", { value: "ARGB" }, "ARGB"),
  );
  const bitSel = el("select", null, ...[0, 1, 2, 3, 4, 5, 6, 7].map((b) => el("option", { value: String(b) }, `Bit ${b}`)));
  const orderSel = el("select", null,
    el("option", { value: "msb" }, "MSB First"),
    el("option", { value: "lsb" }, "LSB First"),
  );
  const scanSel = el("select", null,
    el("option", { value: "row" }, L("按行 Row", "Row")),
    el("option", { value: "column" }, L("按列 Column", "Column")),
  );
  let lastExtracted = null;

  const renderMagicHits = (bytes) => {
    magicHost.replaceChildren();
    if (!bytes || !bytes.length || typeof ss.findMagicOffsets !== "function") return;
    const hits = ss.findMagicOffsets(bytes, 12);
    if (!hits.length) return;
    magicHost.append(
      el("fieldset", null,
        el("legend", null, L(`内嵌文件魔数命中 (${hits.length})`, `Embedded File Magic Hits (${hits.length})`)),
        ...hits.map((h) => {
          const hexOff = "0x" + h.offset.toString(16);
          const sliced = bytes.subarray(h.offset);
          const carvedName = `${currentName}_0x${h.offset.toString(16)}.${h.ext}`;
          return el("div", { class: "min-row" },
            el("code", null, `${h.format} @ ${hexOff} (${formatBytes(sliced.length)})`),
            el("button", {
              type: "button",
              onclick: () => downloadBytes(sliced, carvedName, h.mime),
            }, L(`从 ${hexOff} 截断保存 .${h.ext}`, `Carve from ${hexOff} (.${h.ext})`)),
            el("button", {
              type: "button",
              onclick: () => {
                engine.views.inspect.setPendingFiles([{ name: carvedName, bytes: new Uint8Array(sliced), lastModified: Date.now() }]);
                location.hash = "#/inspect";
              },
            }, L("送入综合体检", "Send to Triage")),
          );
        }),
      ),
    );
  };

  host.append(
    el("div", { class: "min-row" },
      fileInp,
      el("button", { type: "button", onclick: () => { txIdx--; renderPlane(); } }, "← " + L("上一平面", "Prev")),
      txSel,
      el("button", { type: "button", onclick: () => { txIdx++; renderPlane(); } }, L("下一平面", "Next") + " →"),
      frameSel,
      el("label", null, flipHChk, " ", L("水平镜像", "Flip H")),
      el("label", null, flipVChk, " ", L("垂直镜像", "Flip V")),
      el("label", null, diffPrevChk, " ", L("相邻帧差", "Diff Prev")),
      el("button", {
        type: "button",
        onclick: () => {
          canvas.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBytes(new Uint8Array(buf), `${currentName}-plane-${txIdx + 1}.png`, "image/png"));
          });
        },
      }, L("保存当前视图 PNG", "Save PNG")),
    ),
    el("p", null, statusOut),
    canvas,
    el("fieldset", null,
      el("legend", null, L("Data Extract（位平面数据提取）", "Data Extract (Bit-Plane Extraction)")),
      el("div", { class: "min-row" },
        el("label", null, L("通道/顺序：", "Planes: "), chSel),
        el("label", null, L("位：", "Bit: "), bitSel),
        el("label", null, L("位序：", "Order: "), orderSel),
        el("label", null, L("方向：", "Scan: "), scanSel),
        el("button", {
          type: "button",
          onclick: () => {
            const img = frames[frameIdx] || currentImg;
            if (!img) return;
            try {
              const bit = Number(bitSel.value);
              const val = chSel.value;
              const bits = {
                a: val.includes("A") ? [bit] : [],
                r: val.includes("R") ? [bit] : [],
                g: val.includes("G") ? [bit] : [],
                b: val.includes("B") ? [bit] : [],
              };
              const planeOrder = ["RGB", "RBG", "GRB", "GBR", "BRG", "BGR"].includes(val) ? val : "RGB";
              const res = ss.extractStegSolveData(img, {
                bits,
                order: orderSel.value,
                scan: scanSel.value,
                planeOrder,
                includeHex: true,
              });
              lastExtracted = res.bytes;
              lsbOut.textContent = `提取 ${res.bytes.length} 字节（${res.selectedBits} bit/px）\n\n${res.preview}`;
              renderMagicHits(res.bytes);
            } catch (e) {
              magicHost.replaceChildren();
              lsbOut.textContent = String(e?.message || e);
            }
          },
        }, L("提取数据", "Extract")),
        el("button", {
          type: "button",
          onclick: () => { if (lastExtracted) downloadBytes(lastExtracted, `${currentName}-extract.bin`); },
        }, L("下载原始二进制", "Download Binary")),
      ),
      magicHost,
      lsbOut,
    ),
  );

  // Consume any pending image sent from #/inspect Triage tab
  const pending = engine.views.special.takePendingStegSolve?.();
  if (pending && pending.bytes) {
    await loadBytes(pending.bytes, pending.name);
  }
}

/* CSV uses the same schema, runner and product exports as the main workbench. */
export function renderCsvBatchSection(host, op, dir, baseParams) {
  const det = el("details", { class: "min-csv" }, el("summary", null,
    L("CSV 表格批量任务（逐行参数 / 完整产物 ZIP）", "CSV Table Batch Runner (Per-Row Params & ZIP Artifacts)")));
  const schema = engine.batch.schemaForOp(op);
  const csvTa = el("textarea", { rows: "5", spellcheck: "false", placeholder: L("粘贴 CSV，或生成模板", "Paste CSV or generate a template") });
  const statusOut = el("output", { class: "min-csv-status" });
  const fileOut = el("p", { class: "min-csv-files" });
  const outWrap = el("div", { class: "min-table-wrap" });
  const csvInput = el("input", { type: "file", accept: ".csv,text/csv", class: "min-csv-input" });
  const filesInput = el("input", { type: "file", multiple: true, class: "min-csv-files-input" });
  const directoryInput = el("input", { type: "file", multiple: true, webkitdirectory: true, class: "min-csv-dir-input" });
  const files = new Map();
  let results = [], runner = null, generation = 0;
  const showError = e => { statusOut.textContent = String(e?.message || e); };
  const setCsv = async file => {
    const token = ++generation;
    try { const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (token === generation && host.isConnected) { csvTa.value = text; results = []; statusOut.textContent = file.name; }
    } catch (e) { showError(e); }
  };
  csvInput.addEventListener("change", () => { if (csvInput.files[0]) setCsv(csvInput.files[0]); });
  const addFiles = async list => {
    const token = generation;
    try {
      for (const file of Array.from(list || [])) {
        const path = file.webkitRelativePath ? file.webkitRelativePath.split('/').slice(1).join('/') : file.name;
        if (!path || /[\x00-\x1f\x7f\\:]/.test(path) || path.startsWith('/') || path.split('/').some(p => !p || p === '.' || p === '..')) throw new Error(L("无效的文件相对路径", "Invalid relative file path"));
        if (file.size > engine.batch.limits.maxFileBytes) throw new Error(L("单文件超过批量限制", "File exceeds the batch limit"));
        const total = [...files.values()].reduce((n, f) => n + f.bytes.length, 0) - (files.get(path)?.bytes.length || 0) + file.size;
        if (total > engine.batch.limits.maxTotalInputBytes) throw new Error(L("所选文件超过总量限制", "Selected files exceed the total limit"));
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (token !== generation || !host.isConnected) return;
        files.set(path, { bytes, name: file.name, mime: file.type || 'application/octet-stream' });
      }
      fileOut.textContent = L("已选：", "Selected: ") + [...files.keys()].join(', ');
      results = [];
    } catch (e) { showError(e); }
  };
  filesInput.addEventListener("change", () => addFiles(filesInput.files));
  directoryInput.addEventListener("change", () => addFiles(directoryInput.files));
  det.addEventListener("dragover", e => { e.preventDefault(); });
  det.addEventListener("drop", async e => { e.preventDefault(); if (runner) return; const dropped = Array.from(e.dataTransfer?.files || []); const csv = dropped.find(f => /\.csv$/i.test(f.name)); if (csv) await setCsv(csv); await addFiles(dropped.filter(f => f !== csv)); });
  const template = () => engine.batch.buildTemplate(schema).csv;
  const templateBtn = el("button", { type: "button", onclick: () => { csvTa.value = template(); results = []; statusOut.textContent = L("已生成模板", "Template generated"); } }, L("生成模板", "Template"));
  const downloadBtn = el("button", { type: "button", onclick: () => downloadText(template(), `${op.id}-batch-template.csv`, "text/csv;charset=utf-8") }, L("下载模板", "Download Template"));
  const cancelBtn = el("button", { type: "button", disabled: true, onclick: () => runner?.cancel() }, L("取消", "Cancel"));
  const runBtn = el("button", { type: "button", disabled: !engine.batch.verifiedOps.includes(op.id), onclick: async () => {
    if (runner) return;
    try {
      const parsed = engine.batch.tasksFromCsv(csvTa.value, schema, { ops: engine.batch.verifiedOps, files });
      if (parsed.errors.length) { results = []; throw new Error(parsed.errors.map(e => `${e.code}: ${e.message}`).join('\n')); }
      if (!parsed.tasks.length) throw new Error(L("没有可执行行", "No executable rows"));
      runner = engine.batch.createBatchTaskRunner(); cancelBtn.disabled = false; runBtn.disabled = true;
      filesInput.disabled = directoryInput.disabled = csvInput.disabled = csvTa.disabled = templateBtn.disabled = downloadBtn.disabled = true;
      const run = await runner.run(parsed.tasks, { onProgress: p => { if (host.isConnected) statusOut.textContent = `${p.index + 1}/${parsed.tasks.length}`; } });
      if (!host.isConnected) return;
      results = run.results;
      statusOut.textContent = L(`完成：${results.filter(r => r.status === 'ok').length}/${results.length} 成功`, `Done: ${results.filter(r => r.status === 'ok').length}/${results.length} succeeded`);
      outWrap.replaceChildren(el("table", null, el("thead", null, el("tr", null,
        el("th", null, "taskId"), el("th", null, L("状态", "Status")), el("th", null, L("输出 / 文件", "Output / Files")))),
        el("tbody", null, ...results.map(r => el("tr", { 'data-task-status': r.status }, el("td", null, r.taskId), el("td", null, r.status),
          el("td", null, el("code", null, String(r.error?.message || r.text || '').slice(0, 240)),
            ...(r.warnings || []).map(message => el('p', { role: 'status' }, message)),
            ...r.files.map(f => el("button", { type: "button", onclick: () => downloadBytes(f.bytes, f.name, f.mime) }, `${f.name} (${f.bytes.length})`))))))));
    } catch (e) { showError(e); }
    finally { runner?.dispose(); runner = null; cancelBtn.disabled = true; runBtn.disabled = !engine.batch.verifiedOps.includes(op.id);
      filesInput.disabled = directoryInput.disabled = csvInput.disabled = csvTa.disabled = templateBtn.disabled = downloadBtn.disabled = false; }
  } }, L("执行 CSV 批处理", "Run CSV Batch"));
  const exports = el("div", { class: "min-row" },
    el("button", { type: "button", onclick: () => { if (results.length) downloadText(engine.batch.resultsToCsv(results), `batch-${op.id}.csv`, "text/csv;charset=utf-8"); } }, L("导出 CSV", "Export CSV")),
    el("button", { type: "button", onclick: () => { if (results.length) downloadText(JSON.stringify(engine.batch.resultsToJson(results), null, 2), `batch-${op.id}.json`, "application/json;charset=utf-8"); } }, L("导出 JSON", "Export JSON")),
    el("button", { type: "button", onclick: () => { if (!results.length) return; const entries = engine.batch.artifactsToZipEntries(engine.batch.collectArtifacts(results)); if (entries.length) downloadBytes(engine.batch.buildZip(entries), `batch-${op.id}-artifacts.zip`, "application/zip"); } }, L("打包产物 ZIP", "Export ZIP")));
  det.append(el("p", null, L("文件行填 inputKind=file、input=所选相对路径，encoding 留空；每行文件产物独立保留。", "For file rows use inputKind=file, input=selected relative path and an empty encoding. Products remain separate per row.")),
    el("div", { class: "min-row" }, templateBtn, downloadBtn, runBtn, cancelBtn),
    el("label", null, L("导入 CSV：", "Import CSV: "), csvInput),
    el("label", null, L("选择文件：", "Select files: "), filesInput), el("label", null, L("选择目录：", "Select folder: "), directoryInput),
    fileOut, csvTa, exports, statusOut, outWrap);
  host.append(det);
}
