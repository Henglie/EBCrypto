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

/* ============ 2. Original-Image Symbol Keyboard (scoutStick, pigpen+9, dancingMen, semaphore) ============ */
export async function renderSymbolKeyboard(host, opId, params, onInsertToken, onBackspace, onClear) {
  host.replaceChildren();
  try {
    const [catMod, adapter] = await Promise.all([
      engine.views.special.loadSymbolCatalog(),
      engine.views.special.loadSymbolAdapter(),
    ]);
    const catalog = catMod.default || catMod || [];
    const definition = Array.isArray(catalog) ? catalog.find((item) => item.opId === opId) : null;
    if (!definition) return;
    const syms = adapter.availableSymbols(definition, params || {});
    if (!Array.isArray(syms) || !syms.length) return;

    const fs = el("fieldset", null,
      el("legend", null, L(`原图符号键盘（点击输入，共 ${syms.length} 枚）`, `Symbol Keyboard (${syms.length} glyphs)`)),
    );
    const grid = el("div", { class: "min-sym-grid" });
    for (const s of syms) {
      const token = s.token ?? s.letter ?? s.id ?? "";
      const label = s.letter || s.label || token;
      const imgSrc = s.src || s.image || s.url;
      grid.append(
        el("button", {
          type: "button",
          class: "min-sym-btn",
          disabled: Boolean(s.disabled),
          title: `${label} (${token})`,
          "aria-label": `${label}${s.flagged ? " flagged" : ""}`,
          onclick: () => onInsertToken(token + (definition.opId === "dancingMen" && !s.flagged ? "" : " "), s),
        },
          imgSrc ? el("img", { src: imgSrc, alt: label }) : null,
          el("small", null, label),
        ),
      );
    }
    fs.append(
      grid,
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => onInsertToken(definition.opId === "scoutStick" ? " / " : " ") }, L("词间空格", "Space")),
        el("button", { type: "button", onclick: onBackspace }, L("退格", "Backspace")),
        el("button", { type: "button", onclick: onClear }, L("清空", "Clear")),
      ),
    );
    host.append(fs);
  } catch { /* fallback to plain text input */ }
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
