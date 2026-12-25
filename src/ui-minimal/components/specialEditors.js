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
  const hiddenGameSizeKey = spec.inputEditor?.kind === "game-grid" ? spec.inputEditor.sizeParameter : null;
  const visibleParams = (spec.params || []).filter((p) => !p.hiddenByIoView && !p.uiHidden && p.key !== hiddenGameSizeKey);
  if (!visibleParams.length) return;

  const grid = el("div", { class: "min-param-grid" });
  const fieldEls = new Map();

  const shouldShowParam = (p) => {
    if (p.dir && currentDir && p.dir !== currentDir) return false;
    if (p.mode && paramValues.mode != null) {
      const allowed = Array.isArray(p.mode)
        ? p.mode.flatMap((m) => String(m).split(",").map((s) => s.trim()).filter(Boolean))
        : String(p.mode).split(",").map((s) => s.trim()).filter(Boolean);
      if (allowed.length && !allowed.includes(String(paramValues.mode))) return false;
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
      appendParamFileHelper(field, spec, p, paramValues, (v) => {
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
      appendParamFileHelper(field, spec, p, paramValues, (v) => { ta.value = v; updateSize(v); notify(v); });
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
      appendParamFileHelper(field, spec, p, paramValues, (v) => { inp.value = v; updateSize(v); notify(v); });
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

function appendParamFileHelper(field, spec, p, paramValues, onValue) {
  const policy = p.filePolicy;
  if (!policy || policy.allowed === false) return;
  const multiline = p.type === "textarea" || p.ui === "bigText";
  const supportsRaw = Boolean(policy.rawEncodingParam);
  const fTextInp = el("input", { type: "file", style: { display: "none" } });
  const fRawInp = supportsRaw ? el("input", { type: "file", style: { display: "none" } }) : null;
  const msg = el("small");

  const importFile = async (f, mode = "text") => {
    if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const rawEncRaw = policy.rawEncodingParam ? String(paramValues?.[policy.rawEncodingParam] || "hex").toLowerCase() : "utf8";
      const encoding = ["hex", "base64", "latin1", "utf8"].includes(rawEncRaw)
        ? rawEncRaw
        : (rawEncRaw === "b64" ? "base64" : rawEncRaw === "utf-8" ? "utf8" : "hex");
      const text = engine.paramFile.decodeParameterFile(bytes, policy, {
        mode,
        encoding: mode === "raw" ? encoding : "utf8",
        multiline,
      });
      onValue(text);
      msg.textContent = L(
        `已从 ${f.name} 载入（${mode === "raw" ? `原始字节→${encoding}` : "文本"}，${formatBytes(f.size)}）`,
        `Loaded ${f.name} (${mode === "raw" ? `raw→${encoding}` : "text"}, ${formatBytes(f.size)})`,
      );
    } catch (e) {
      msg.textContent = L("载入失败：", "Load failed: ") + (e?.message || e);
    }
  };

  fTextInp.addEventListener("change", async () => {
    await importFile(fTextInp.files?.[0], "text");
    fTextInp.value = "";
  });
  if (fRawInp) {
    fRawInp.addEventListener("change", async () => {
      await importFile(fRawInp.files?.[0], "raw");
      fRawInp.value = "";
    });
  }

  // Drag-and-drop file onto parameter field
  field.addEventListener("dragover", (e) => { e.preventDefault(); });
  field.addEventListener("drop", async (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    await importFile(f, "text");
  });

  field.append(
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: () => fTextInp.click() }, L("从文件导入文本", "Load Text File")),
      supportsRaw ? el("button", { type: "button", onclick: () => fRawInp.click() }, L("以原始字节导入", "Load Raw Bytes")) : null,
      fTextInp,
      fRawInp,
      msg,
    ),
  );
}

/* ============ 2. Unified Bidirectional Original-Image Symbol Keyboard & Output Strip (all 34 ops) ============ */
function makeMinimalGlyphMedia(s) {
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
}

export async function mountMinimalSymbolKeyboard({
  host,
  opId,
  getDirection,
  getParams,
  getText,
  onSyncText,
  onToggleRawInput,
  onAutoRun,
}) {
  host.replaceChildren();
  try {
    const mod = await engine.views.special.loadSymbolController();
    const def = mod.findSymbolDefinition(opId);
    if (!def) return null;

    const controller = mod.createSymbolInputController({
      opId,
      initialDirection: getDirection(),
      initialParams: getParams(),
      initialText: getText(),
    });
    if (!controller) return null;

    let hideHints = false;
    let alive = true;

    const render = () => {
      if (!alive || !host.isConnected) return;
      const snap = controller.getState();
      onToggleRawInput?.(snap.mode === "visual");

      const modeName = `min-sym-mode-${opId.replace(/[^a-z0-9_-]/gi, "_")}`;
      const modeBar = el("div", { class: "min-row" },
        el("strong", null, L("输入方式：", "Input Mode: ")),
        el("label", null,
          el("input", {
            type: "radio",
            name: modeName,
            value: "visual",
            checked: snap.mode === "visual",
            onchange: () => {
              const s = controller.setMode("visual", getParams());
              onSyncText?.(s.text, true);
              render();
              onAutoRun?.();
            },
          }),
          " ",
          L("图片点选", "Visual Symbols"),
        ),
        el("label", null,
          el("input", {
            type: "radio",
            name: modeName,
            value: "text",
            checked: snap.mode === "text",
            onchange: () => {
              const s = controller.setMode("text", getParams());
              onSyncText?.(s.text, false);
              render();
            },
          }),
          " ",
          L("文本输入", "Text Input"),
        ),
        snap.mode === "text" && getText()?.trim()
          ? el("button", {
              type: "button",
              onclick: () => {
                controller.setText(getText(), getParams());
                const s = controller.setMode("visual", getParams());
                onSyncText?.(s.text, true);
                render();
                onAutoRun?.();
              },
            }, L("同步到图片点选", "Sync to Visual"))
          : null,
      );

      if (snap.mode !== "visual") {
        host.replaceChildren(el("div", { "data-symbol-keyboard": opId, "data-mode": "text" }, modeBar));
        return;
      }

      const fs = el("fieldset", { "data-symbol-keyboard": opId, "data-mode": "visual" },
        el("legend", null, L(
          snap.direction === "encode"
            ? `图片点选编码（点击添加字符，共 ${snap.symbols.length} 枚）`
            : `原始图符键盘（点击输入密文，共 ${snap.symbols.length} 枚）`,
          snap.direction === "encode"
            ? `Visual Encode Picker (${snap.symbols.length} glyphs)`
            : `Symbol Keyboard (${snap.symbols.length} glyphs)`,
        )),
        modeBar,
      );

      const noteText = L(def.legacyWarning || "", def.legacyWarningEn || "");
      if (noteText) fs.append(el("p", null, el("small", null, noteText)));

      if (snap.direction === "decode") {
        fs.append(
          el("label", { class: "min-row" },
            el("input", {
              type: "checkbox",
              checked: hideHints,
              onchange: (e) => { hideHints = e.currentTarget.checked; render(); },
            }),
            " ",
            L("隐藏字母提示（盲认图符）", "Hide letter captions"),
          ),
        );
      }

      const tray = el("div", { class: "min-row", style: { minHeight: "36px", padding: "6px", border: "1px dashed currentColor", alignItems: "center" } });
      if (!snap.sequence.length) {
        tray.append(el("small", null, L("已选图符序列（点击下方图符添加，点击序列项可删除）", "Selected symbol sequence (click glyphs below to add, click chip to delete)")));
      } else {
        snap.sequence.forEach((item, idx) => {
          if (item === "@space") {
            tray.append(el("button", {
              type: "button",
              title: L("点击删除此分隔", "Click to remove"),
              onclick: () => {
                const s = controller.removeAt(idx, getParams());
                onSyncText?.(s.text, true);
                render();
                onAutoRun?.();
              },
            }, "␣"));
          } else {
            const sym = snap.symbols.find((x) => x.id === item) || def.symbols?.find((x) => x.id === item);
            tray.append(el("button", {
              type: "button",
              class: "min-sym-btn",
              title: L(`点击删除 #${idx + 1}`, `Click to remove #${idx + 1}`),
              onclick: () => {
                const s = controller.removeAt(idx, getParams());
                onSyncText?.(s.text, true);
                render();
                onAutoRun?.();
              },
            }, sym ? makeMinimalGlyphMedia(sym) : item));
          }
        });
      }
      fs.append(tray);

      const grid = el("div", { class: "min-sym-grid" });
      for (const s of snap.symbols) {
        const label = hideHints && snap.direction === "decode"
          ? ""
          : (s.disabled ? "—" : (s.subLabel || s.letter || s.label || "—"));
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
            onclick: () => {
              const next = controller.appendSymbol(s.id, getParams());
              onSyncText?.(next.text, true);
              render();
              onAutoRun?.();
            },
          },
            makeMinimalGlyphMedia(s),
            label ? el("small", null, label) : null,
          ),
        );
      }

      const carrierCopyBtn = el("button", { type: "button", onclick: () => copyText(snap.text || "", carrierCopyBtn) }, L("复制载体", "Copy"));
      fs.append(
        grid,
        el("div", { class: "min-row" },
          el("button", {
            type: "button",
            disabled: !snap.supportsSpace,
            onclick: () => {
              const next = controller.appendSpace(getParams());
              onSyncText?.(next.text, true);
              render();
              onAutoRun?.();
            },
          }, L(snap.spaceLabel || "词间空格", snap.spaceLabelEn || "Word space")),
          el("button", {
            type: "button",
            disabled: !snap.sequence.length,
            onclick: () => {
              const next = controller.undo(getParams());
              onSyncText?.(next.text, true);
              render();
              onAutoRun?.();
            },
          }, L("撤回一项", "Remove last")),
          el("button", {
            type: "button",
            disabled: !snap.sequence.length && !snap.text,
            onclick: () => {
              const next = controller.clear(getParams());
              onSyncText?.(next.text, true);
              render();
              onAutoRun?.();
            },
          }, L("清空", "Clear")),
        ),
        el("details", null,
          el("summary", null, L("查看/复制兼容文本载体", "View/Copy Compatible Text Carrier")),
          el("div", { class: "min-row" }, el("code", null, snap.text || L("（空）", "(empty)")), carrierCopyBtn),
        ),
        def.source?.url
          ? el("p", null, el("small", null, L("原图来源：", "Original images: "), el("a", { href: def.source.url, target: "_blank", rel: "noopener noreferrer" }, "dCode.fr · CC-BY")))
          : null,
      );
      host.replaceChildren(fs);
    };

    const initSnap = controller.getState();
    onSyncText?.(initSnap.text, initSnap.mode === "visual");
    render();

    return {
      setDirection(dir) {
        const s = controller.setDirection(dir, getParams());
        onSyncText?.(s.text, s.mode === "visual");
        render();
      },
      syncParams() {
        const s = controller.updateParams(getParams());
        onSyncText?.(s.text, s.mode === "visual");
        render();
      },
      syncFromRawText(text) {
        controller.setText(text, getParams());
      },
      transferFromOutput(targetDir, outputText) {
        const s = controller.transferFromOutput(targetDir, outputText, getParams());
        onSyncText?.(s.text, s.mode === "visual");
        render();
      },
      reset() {
        const s = controller.clear(getParams());
        onSyncText?.(s.text, s.mode === "visual");
        render();
      },
      destroy() { alive = false; },
    };
  } catch {
    return null;
  }
}

export async function renderMinimalSymbolOutputStrip(host, { opId, direction, outputText, params, plaintextInput }) {
  if (!host || (direction !== "encode" && direction !== "run")) return;
  try {
    const mod = await engine.views.special.loadSymbolController();
    const def = mod.findSymbolDefinition(opId);
    if (!def) return;
    const resolved = mod.resolveOutputSymbols(def, outputText, params || {}, plaintextInput || "");
    const items = Array.isArray(resolved) ? resolved : (resolved?.items || []);
    const visualCount = items.filter((it) => it.kind === "symbol").length;
    if (!visualCount) return;

    const strip = el("div", { class: "min-row", "data-min-symbol-strip": opId, style: { flexWrap: "wrap", gap: "6px", padding: "8px", background: "#fff", color: "#111", border: "1px solid currentColor" } });
    for (const it of items) {
      if (it.kind === "symbol" && it.symbol) {
        strip.append(el("span", { title: it.symbol.letter || "", style: { display: "inline-flex", alignItems: "center", justifyContent: "center" } }, makeMinimalGlyphMedia(it.symbol)));
      } else if (it.kind === "space") {
        strip.append(el("span", { style: { display: "inline-block", width: "16px" } }, " "));
      } else if (it.kind === "newline") {
        strip.append(el("span", { style: { flexBasis: "100%", height: "0" } }));
      } else if (it.text) {
        strip.append(el("code", null, it.text));
      }
    }

    const exportPngBtn = el("button", {
      type: "button",
      onclick: async () => {
        try {
          const tile = 44;
          const pad = 12;
          const perRow = Math.min(16, Math.max(1, items.length));
          const rows = Math.max(1, Math.ceil(items.length / perRow));
          const canvas = document.createElement("canvas");
          canvas.width = pad * 2 + perRow * tile;
          canvas.height = pad * 2 + rows * tile;
          const g = canvas.getContext("2d");
          g.fillStyle = "#ffffff";
          g.fillRect(0, 0, canvas.width, canvas.height);
          const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
          const cache = new Map();
          let col = 0; let row = 0;
          for (const it of items) {
            if (it.kind === "newline") { col = 0; row++; continue; }
            if (col >= perRow) { col = 0; row++; }
            const dx = pad + col * tile;
            const dy = pad + row * tile;
            if (it.kind === "symbol" && it.symbol) {
              const s = it.symbol;
              const src = s.src || s.image || s.url;
              if (src) {
                let im = cache.get(src);
                if (!im) { im = await loadImg(src); cache.set(src, im); }
                if (Array.isArray(s.region) && s.region.length === 4) {
                  const [sx, sy, sw, sh] = s.region;
                  const scaleX = s.width ? im.naturalWidth / s.width : 1;
                  const scaleY = s.height ? im.naturalHeight / s.height : 1;
                  g.drawImage(im, sx * scaleX, sy * scaleY, sw * scaleX, sh * scaleY, dx + 2, dy + 2, tile - 4, tile - 4);
                } else {
                  g.drawImage(im, dx + 2, dy + 2, tile - 4, tile - 4);
                }
              } else if (s.glyphText) {
                g.fillStyle = "#111111";
                g.font = "28px sans-serif";
                g.textAlign = "center";
                g.textBaseline = "middle";
                g.fillText(s.glyphText, dx + tile / 2, dy + tile / 2);
              }
            }
            col++;
          }
          canvas.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBytes(new Uint8Array(buf), `${opId.replace(/[^a-z0-9_-]/gi, "_")}-symbols.png`, "image/png"));
          }, "image/png");
        } catch { /* ignore */ }
      },
    }, L("导出图形 PNG", "Export Symbols PNG"));

    host.prepend(
      el("fieldset", { "data-symbol-output": opId },
        el("legend", null, L(`密文图形输出（共 ${visualCount} 枚）`, `Visual Symbol Output (${visualCount} glyphs)`)),
        el("div", { class: "min-row" }, exportPngBtn),
        strip,
      ),
    );
  } catch { /* ignore */ }
}

export const renderSymbolKeyboard = (host, opId, params, onSetText, getCurrentText) =>
  mountMinimalSymbolKeyboard({
    host,
    opId,
    getDirection: () => "decode",
    getParams: () => params || {},
    getText: () => (typeof getCurrentText === "function" ? getCurrentText() : ""),
    onSyncText: (text) => onSetText?.(text),
  });

/* ============ 3. Interactive Game Grid Editor (Sudoku / LightsOut / Taquin / Latin / Takuzu) ============ */
export async function renderGameGridEditor(host, op, getInputText, setInputText, opts = {}) {
  host.replaceChildren();
  try {
    const gc = await engine.views.special.loadGameContract();
    const decl = gc.gameInputDeclaration(op);
    if (!decl) return null;

    const getParams = typeof opts.getParams === "function" ? opts.getParams : () => ({});
    const onParamsChange = typeof opts.onParamsChange === "function" ? opts.onParamsChange : () => {};
    let currentSize = decl.defaultSize;
    const initSizeParam = decl.sizeParameter ? Number(getParams()?.[decl.sizeParameter]) : 0;
    if (decl.sizes.includes(initSizeParam)) currentSize = initSizeParam;

    let board = gc.gameBoard(decl, currentSize);
    let lastError = "";
    let writing = false;

    const parseExisting = (raw) => {
      const text = String(raw ?? "").trim();
      if (!text) {
        board = gc.gameBoard(decl, currentSize);
        lastError = "";
        return true;
      }
      try {
        const parsed = gc.parseGameText(decl, text);
        board = parsed;
        currentSize = parsed.size;
        lastError = "";
        return true;
      } catch (e) {
        lastError = String(e?.message || e);
        return false;
      }
    };

    parseExisting(getInputText());

    const fs = el("fieldset", { "data-game-grid": decl.game },
      el("legend", null, L(`交互式棋盘输入（${decl.game}）`, `Interactive Game Grid (${decl.game})`)),
    );
    const gridHost = el("div");
    const statusOut = el("small");

    const sizeSel = decl.sizes.length > 1
      ? el("select", {
          "aria-label": L("棋盘尺寸", "Board Size"),
          onchange: () => {
            const nextSz = Number(sizeSel.value);
            if (!decl.sizes.includes(nextSz)) return;
            currentSize = nextSz;
            board = gc.gameBoard(decl, currentSize);
            lastError = "";
            if (decl.sizeParameter) onParamsChange(decl.sizeParameter, currentSize);
            writeBoard();
            redraw();
          },
        }, ...decl.sizes.map((n) => el("option", { value: String(n), selected: n === currentSize }, `${n}×${n}`)))
      : null;

    const writeBoard = () => {
      try {
        gc.validateGameBoard(decl, board, { conflicts: true });
        lastError = "";
        const rows = gc.gameRowText(decl, board);
        writing = true;
        try {
          setInputText(rows.join("\n"), rows);
        } finally {
          writing = false;
        }
      } catch (e) {
        lastError = String(e?.message || e);
        try {
          gc.validateGameBoard(decl, board, { conflicts: false });
          const rawRows = board.cells.map((row) => {
            if (decl.game === "takuzu") return row.map((v) => (v === null ? "." : String(v))).join("");
            if (decl.serialization === "space-integers" || decl.serialization === "latin-integers") return row.join(" ");
            if (decl.serialization === "sudoku-symbols") return row.map((v) => (v === 0 ? "." : v < 10 ? String(v) : String.fromCharCode(55 + v))).join("");
            return row.map((v) => String(v)).join("");
          });
          writing = true;
          try { setInputText(rawRows.join("\n"), rawRows); } finally { writing = false; }
        } catch { /* wait for valid cell value */ }
      }
    };

    const formatCellValue = (cell) => {
      if (decl.game === "takuzu") return cell === null ? "·" : String(cell);
      if (decl.game === "lightsout") return cell ? "1 ●" : "0 ○";
      if (decl.game === "taquin") return cell === 0 ? "" : String(cell);
      if (decl.game === "sudoku") return cell === 0 ? "" : (cell < 10 ? String(cell) : String.fromCharCode(55 + cell));
      return cell === 0 ? "" : String(cell);
    };

    const parseCellInput = (raw, n) => {
      const s = String(raw || "").trim().toUpperCase();
      if (!s || s === "." || s === "_" || s === "0") return 0;
      if (decl.game === "sudoku" && /^[A-C]$/.test(s)) {
        const v = s.charCodeAt(0) - 55;
        return v >= 1 && v <= n ? v : NaN;
      }
      if (!/^\d+$/.test(s)) return NaN;
      const num = Number(s);
      const max = decl.game === "taquin" ? n * n - 1 : n;
      return num >= 0 && num <= max ? num : NaN;
    };

    const redraw = () => {
      if (sizeSel) sizeSel.value = String(board.size);
      const n = board.size;
      const rows = board.cells;
      statusOut.textContent = lastError
        ? L("校验提示：", "Validation: ") + lastError
        : L(`${n}×${n} ${decl.game} 棋盘就绪（可直接点击/输入，下方文本框双向同步）`, `${n}×${n} ${decl.game} board ready (synced with text below)`);

      const grid = el("div", {
        class: "min-game-grid",
        style: { gridTemplateColumns: `repeat(${Math.max(1, n)}, minmax(2.2rem, 2.8rem))` },
      });
      const box = decl.game === "sudoku" && decl.boxes ? decl.boxes[n] : null;
      rows.forEach((row, r) => {
        row.forEach((cell, c) => {
          const cellStyle = {};
          if (box) {
            const [bh, bw] = box;
            if ((c + 1) % bw === 0 && c + 1 < n) cellStyle.marginInlineEnd = "4px";
            if ((r + 1) % bh === 0 && r + 1 < n) cellStyle.marginBottom = "4px";
          }
          if (decl.game === "lightsout" || decl.game === "taquin") {
            const btn = el("button", {
              type: "button",
              class: "min-game-cell",
              style: cellStyle,
              "aria-label": `${r + 1},${c + 1}: ${formatCellValue(cell) || "empty"}`,
              onclick: () => {
                try {
                  const res = gc.playGameCell(decl, board, r, c);
                  if (res && res.board) {
                    board = res.board;
                    writeBoard();
                    redraw();
                  }
                } catch (e) {
                  lastError = String(e?.message || e);
                  redraw();
                }
              },
            }, formatCellValue(cell) || "·");
            grid.append(btn);
          } else if (decl.game === "takuzu") {
            const btn = el("button", {
              type: "button",
              class: "min-game-cell",
              style: cellStyle,
              "aria-label": `${r + 1},${c + 1}: ${formatCellValue(cell)}`,
              onclick: () => {
                const next = structuredClone(board);
                const cur = next.cells[r][c];
                next.cells[r][c] = cur === null ? 0 : cur === 0 ? 1 : null;
                board = next;
                writeBoard();
                redraw();
              },
            }, formatCellValue(cell));
            grid.append(btn);
          } else {
            const inp = el("input", {
              type: "text",
              class: "min-game-cell",
              style: cellStyle,
              maxlength: n >= 10 ? "2" : "1",
              value: formatCellValue(cell),
              "aria-label": `${r + 1},${c + 1}`,
              onchange: () => {
                const v = parseCellInput(inp.value, n);
                if (!Number.isInteger(v)) {
                  lastError = L(`格子 (${r + 1},${c + 1}) 需填写 0..${n}`, `Cell (${r + 1},${c + 1}) must be 0..${n}`);
                  inp.value = formatCellValue(board.cells[r][c]);
                  redraw();
                  return;
                }
                const next = structuredClone(board);
                next.cells[r][c] = v;
                board = next;
                writeBoard();
                redraw();
              },
            });
            grid.append(inp);
          }
        });
      });
      gridHost.replaceChildren(grid);
    };

    const toolbar = el("div", { class: "min-row" },
      sizeSel ? el("label", null, L("尺寸：", "Size: "), sizeSel) : null,
      el("button", {
        type: "button",
        onclick: () => {
          parseExisting(getInputText());
          redraw();
        },
      }, L("从文本刷新棋盘", "Sync from Text")),
      el("button", {
        type: "button",
        onclick: () => {
          board = gc.gameBoard(decl, currentSize);
          lastError = "";
          writeBoard();
          redraw();
        },
      }, L("重置默认", "Reset Board")),
      decl.game === "lightsout"
        ? el("button", {
            type: "button",
            onclick: () => {
              const next = gc.gameBoard(decl, currentSize);
              next.cells = next.cells.map((row) => row.map(() => 1));
              board = next;
              writeBoard();
              redraw();
            },
          }, L("全亮", "All On"))
        : null,
    );

    redraw();
    fs.append(toolbar, statusOut, gridHost);
    host.append(fs);

    return {
      decl,
      sync: () => {
        if (writing) return;
        parseExisting(getInputText());
        redraw();
      },
      importText: (text) => {
        const ok = parseExisting(text);
        if (ok && decl.sizeParameter) onParamsChange(decl.sizeParameter, board.size);
        redraw();
        return ok;
      },
      dispose: () => fs.remove(),
    };
  } catch {
    return null;
  }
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
    } else if (spec.game === "countdown") {
      const nums = (state.tiles || []).join(" ");
      if (String(cur.nums ?? "") !== nums) patch.nums = nums;
      if (String(cur.target ?? "") !== String(state.target ?? "")) patch.target = String(state.target ?? "");
    } else if (spec.game === "magic-square") {
      if (String(cur.n ?? "") !== String(state.size ?? 3)) patch.n = String(state.size ?? 3);
    } else if (spec.game === "biology") {
      if (state.mode && String(cur.mode ?? "") !== String(state.mode)) patch.mode = state.mode;
      if (state.mode === "life" && String(cur.steps ?? "") !== String(state.steps ?? 1)) patch.steps = String(state.steps ?? 1);
    } else if (spec.game === "maze") {
      if (String(cur.w ?? "") !== String(state.cols ?? 5)) patch.w = String(state.cols ?? 5);
      if (String(cur.h ?? "") !== String(state.rows ?? 5)) patch.h = String(state.rows ?? 5);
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
      let minSetSvgSeq = 0;
      const buildMinSetSvg = (card) => {
        if (!contract.describeSetCardSvg) return el("span", null, `${card.count}${card.color}${card.shape}${card.shading}`);
        const NS = "http://www.w3.org/2000/svg";
        const d = contract.describeSetCardSvg(card);
        const svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", `${d.viewBox.x} ${d.viewBox.y} ${d.viewBox.width} ${d.viewBox.height}`);
        svg.setAttribute("width", "38"); svg.setAttribute("height", "56");
        const pfx = `minset-${d.code}-${++minSetSvgSeq}-`;
        if (d.defs?.length) {
          const defs = document.createElementNS(NS, "defs");
          for (const pat of d.defs) {
            const pe = document.createElementNS(NS, "pattern");
            pe.setAttribute("id", pfx + pat.id); pe.setAttribute("width", String(pat.width)); pe.setAttribute("height", String(pat.height));
            pe.setAttribute("patternUnits", pat.patternUnits); pe.setAttribute("patternTransform", pat.patternTransform);
            for (const ch of pat.children || []) {
              const le = document.createElementNS(NS, ch.tag);
              le.setAttribute("x1", String(ch.x1)); le.setAttribute("y1", String(ch.y1)); le.setAttribute("x2", String(ch.x2)); le.setAttribute("y2", String(ch.y2));
              le.setAttribute("stroke", ch.stroke); le.setAttribute("stroke-width", String(ch.strokeWidth));
              pe.append(le);
            }
            defs.append(pe);
          }
          svg.append(defs);
        }
        const fr = document.createElementNS(NS, "rect");
        fr.setAttribute("x", String(d.frame.x)); fr.setAttribute("y", String(d.frame.y)); fr.setAttribute("width", String(d.frame.width)); fr.setAttribute("height", String(d.frame.height));
        fr.setAttribute("rx", String(d.frame.rx)); fr.setAttribute("fill", d.frame.fill); fr.setAttribute("stroke", d.frame.stroke); fr.setAttribute("stroke-width", "2");
        svg.append(fr);
        for (const sym of d.symbols) {
          const se = document.createElementNS(NS, sym.tag);
          if (sym.tag === "rect") { se.setAttribute("x", String(sym.x)); se.setAttribute("y", String(sym.y)); se.setAttribute("width", String(sym.width)); se.setAttribute("height", String(sym.height)); se.setAttribute("rx", String(sym.rx)); }
          else if (sym.tag === "polygon") { se.setAttribute("points", sym.points); }
          else { se.setAttribute("d", sym.d); }
          se.setAttribute("fill", d.palette.patternId ? `url(#${pfx}${d.palette.patternId})` : sym.fill);
          se.setAttribute("stroke", sym.stroke); se.setAttribute("stroke-width", String(sym.strokeWidth));
          svg.append(se);
        }
        return svg;
      };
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
          buildMinSetSvg(setDraft),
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
            }, buildMinSetSvg(c), ` ${code} ×`);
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
    } else if (spec.archetype === "lockpad-3x3") {
      stage.append(
        el("div", { class: "min-row" },
          el("strong", null, L("路径：", "Path:") + (state.path || []).join("→")),
          el("button", { type: "button", disabled: (state.path || []).length <= 1, onclick: () => { state.path = state.path.slice(0, -1); render(); commit(); } }, L("退一步", "Undo")),
          el("button", { type: "button", onclick: () => { state.path = [1]; render(); commit(); } }, L("重置", "Reset")),
        ),
        el("div", { class: "min-game-grid", style: { gridTemplateColumns: "repeat(3, minmax(2.4rem, 3rem))" } },
          ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((dot) => {
            const idx = (state.path || []).indexOf(dot);
            return el("button", {
              type: "button", class: "min-game-cell", "aria-pressed": String(idx >= 0),
              onclick: () => {
                try {
                  const res = contract.stepAndroidPattern(state, dot, { autoMidpoint: true });
                  state = res && res.state ? res.state : res;
                  render();
                  commit();
                } catch (e) {
                  notify(contract.puzzleError(e, locale), true);
                }
              },
            }, idx >= 0 ? `${dot}#${idx + 1}` : String(dot));
          }),
        ),
      );
    } else if (spec.archetype === "number-tiles-target") {
      const tInp = el("input", { type: "text", inputmode: "numeric", size: "8", value: String(state.target ?? 0), oninput: () => { const n = Number(tInp.value.trim()); if (Number.isFinite(n)) { state.target = Math.trunc(n); commit(); } } });
      stage.append(
        el("div", { class: "min-row" }, el("label", null, L("目标：", "Target:"), tInp)),
        el("div", { class: "min-row" },
          ...(state.tiles || []).map((v, idx) => {
            const inp = el("input", { type: "text", inputmode: "numeric", size: "4", value: String(v), oninput: () => { const n = Number(inp.value.trim()); if (Number.isInteger(n) && n >= 0) { state.tiles[idx] = n; commit(); } } });
            return el("span", { class: "min-row" }, inp, el("button", { type: "button", disabled: state.tiles.length <= spec.minTiles, onclick: () => { state.tiles.splice(idx, 1); render(); commit(); } }, "×"));
          }),
        ),
        el("div", { class: "min-row" },
          ...(spec.tilePalette || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 50, 75, 100]).map((v) =>
            el("button", { type: "button", disabled: (state.tiles || []).length >= spec.maxTiles, onclick: () => { state.tiles.push(v); render(); commit(); } }, `+${v}`)),
        ),
      );
    } else if (spec.archetype === "expression-slots") {
      const sideRow = (k, lbl) => el("div", { class: "min-row" },
        el("small", null, lbl),
        ...(state[k] || []).map((tok, i) => {
          const inp = el("input", { type: "text", size: "4", value: tok.value, oninput: () => { const v = inp.value.trim(); const kind = v === "?" ? "hole" : /^[+\-*/]$/.test(v) ? "op" : /^[()]$/.test(v) ? "paren" : "number"; state[k][i] = { kind, value: v || "?" }; commit(); } });
          return el("span", { class: "min-row" }, inp, el("button", { type: "button", disabled: state[k].length <= 1, onclick: () => { state[k].splice(i, 1); render(); commit(); } }, "×"));
        }),
        el("button", { type: "button", onclick: () => { state[k].push({ kind: "hole", value: "?" }); render(); commit(); } }, "+?"),
        el("button", { type: "button", onclick: () => { state[k].push({ kind: "op", value: "+" }); render(); commit(); } }, "+op"),
      );
      stage.append(sideRow("lhs", L("左：", "LHS:")), sideRow("rhs", L("右：", "RHS:")));
    } else if (spec.archetype === "magic-grid") {
      stage.append(
        el("div", { class: "min-row" },
          makeSelect(L("阶数：", "N:"), [3, 4, 5, 6, 7], state.size, (v) => { state.size = Number(v); state.cells = contract.generateCanonicalMagicSquare(state.size); render(); commit(); }),
          el("button", { type: "button", onclick: () => { state.cells = contract.generateCanonicalMagicSquare(state.size); render(); commit(); } }, L("标准填充", "Canonical")),
        ),
        el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${state.size}, minmax(2.2rem, 2.8rem))` } },
          ...Array.from({ length: state.size * state.size }, (_, i) => {
            const r = Math.floor(i / state.size), c = i % state.size;
            const inp = el("input", { type: "text", inputmode: "numeric", class: "min-game-cell", value: state.cells[r][c] == null ? "" : String(state.cells[r][c]), oninput: () => { const n = parseInt(inp.value.trim(), 10); state.cells[r][c] = Number.isInteger(n) ? n : null; commit(); } });
            return inp;
          }),
        ),
      );
    } else if (spec.archetype === "life-grid-or-sequence") {
      const mode = state.mode || "life";
      stage.append(el("div", { class: "min-row" }, makeSelect(L("模式：", "Mode:"), spec.modes || ["life", "codon", "translate", "reverse"], mode, (v) => { state.mode = v; render(); commit(); })));
      if (mode === "life") {
        stage.append(el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${state.cols}, minmax(2rem, 2.3rem))` } },
          ...Array.from({ length: state.rows * state.cols }, (_, i) => {
            const r = Math.floor(i / state.cols), c = i % state.cols;
            const alive = state.cells[r][c] === 1 || state.cells[r][c] === "#" || state.cells[r][c] === "1";
            return el("button", { type: "button", class: "min-game-cell", "aria-pressed": String(alive), onclick: () => { state = contract.toggleBiologyLifeCell(state, r, c); render(); commit(); } }, alive ? "■" : "·");
          }),
        ));
      } else {
        const inp = el("input", { type: "text", size: "24", value: state.sequence || "", oninput: () => { state.sequence = inp.value.trim().toUpperCase(); commit(); } });
        stage.append(el("div", { class: "min-row" }, el("label", null, L("序列：", "Seq:"), inp)));
      }
    } else if (spec.archetype === "maze-grid") {
      const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${state.cols}, minmax(2rem, 2.3rem))` } });
      for (let r = 0; r < state.rows; r++) for (let c = 0; c < state.cols; c++) {
        const isS = state.start?.row === r && state.start?.col === c;
        const isE = state.end?.row === r && state.end?.col === c;
        const v = isS ? "S" : isE ? "E" : state.cells[r][c];
        grid.append(el("button", { type: "button", class: "min-game-cell", onclick: () => { state = contract.toggleMazeCell(state, r, c); render(); commit(); } }, v === "." ? "·" : v));
      }
      stage.append(grid);
    } else if (spec.archetype === "tarot-picker") {
      stage.append(el("div", { class: "min-row" },
        ...(contract.TAROT_MAJOR_ARCANA || []).map((c) => el("button", {
          type: "button", "aria-pressed": String(state.arcana === "major" && state.index === c.index),
          onclick: () => { state.arcana = "major"; state.index = c.index; render(); commit(); },
        }, `${c.roman} ${L(c.nameZh, c.name)}`)),
      ));
    } else if (spec.archetype === "playing-card-matrix") {
      const SUITS = contract.PLAYING_CARD_SUITS || ["S", "H", "D", "C"];
      const SYMS = contract.PLAYING_CARD_SUIT_SYMBOLS || { S: "♠", H: "♥", D: "♦", C: "♣" };
      const RANKS = contract.PLAYING_CARD_RANKS || ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
      stage.append(el("div", { class: "min-puzzle-card-matrix" },
        ...SUITS.map((s) => el("div", { class: "min-row" },
          ...RANKS.map((r) => el("button", {
            type: "button", "aria-pressed": String(state.suit === s && state.rank === r),
            onclick: () => { state.suit = s; state.rank = r; render(); commit(); },
          }, `${r}${SYMS[s]}`)),
        )),
      ));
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

/* ============ 4. StegSolve 6-Tab Interactive Workbench (100% parity with Normal Edition) ============ */
const COMBINE_MODE_LABELS = [
  "0 · XOR",
  "1 · OR",
  "2 · AND",
  "3 · ADD (24-bit)",
  "4 · ADD (Separate RGB)",
  "5 · SUB (24-bit)",
  "6 · SUB (Separate RGB)",
  "7 · MUL (24-bit)",
  "8 · MUL (Separate RGB)",
  "9 · Lightest (Max)",
  "10 · Darkest (Min)",
  "11 · Horizontal Interlace",
  "12 · Vertical Interlace",
];

export async function renderStegSolveWorkbench(host) {
  host.replaceChildren(el("h1", null, L("StegSolve · 图像位平面与隐写综合分析", "StegSolve · Image Bit-Plane & Stego Analyzer")));
  const [ss, apngMod] = await Promise.all([
    engine.views.special.loadStegSolve(),
    engine.views.special.loadApngTiming().catch(() => null),
  ]);

  let currentImg = null;
  let currentRawBytes = null;
  let currentFileName = "stegsolve.png";
  let currentName = "stegsolve";
  let frames = [];
  let frameDelaysMs = [];
  let frameIdx = 0;
  let txIdx = 0;
  let flipH = false;
  let flipV = false;
  let diffPrev = false;
  let zoomPct = 100;
  let activeTab = "transform";
  let playTimer = null;
  let secondImg = null;
  let secondName = "";
  const transforms = ss.STEGSOLVE_TRANSFORMS || [];

  const fileInp = el("input", { type: "file", accept: "image/*" });
  const statusOut = el("output", null, L("请上传或拖入 PNG / APNG / GIF / BMP / JPG 图片。", "Upload or drop a PNG/APNG/GIF/BMP/JPG image."));

  const decodeAnyImage = async (bytes, fallbackBlob = null) => {
    try {
      const decoded = await ss.decodeImageFrames(bytes);
      const list = Array.isArray(decoded) ? decoded : (Array.isArray(decoded?.frames) ? decoded.frames : []);
      if (list.length) return { frames: list, decoded };
    } catch { /* fallback to browser Image */ }
    const blob = fallbackBlob || new Blob([bytes]);
    const url = URL.createObjectURL(blob);
    try {
      const im = await new Promise((resolve, reject) => {
        const elImg = new Image();
        elImg.onload = () => resolve(elImg);
        elImg.onerror = () => reject(new Error(L("浏览器无法解码该图像", "Browser failed to decode image")));
        elImg.src = url;
      });
      const tmp = document.createElement("canvas");
      tmp.width = im.naturalWidth;
      tmp.height = im.naturalHeight;
      const c = tmp.getContext("2d");
      c.drawImage(im, 0, 0);
      const d = c.getImageData(0, 0, tmp.width, tmp.height);
      return { frames: [{ width: tmp.width, height: tmp.height, data: new Uint8ClampedArray(d.data.buffer) }], decoded: null };
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const drawRgbaToCanvas = (cvs, imgObj, zoom = 100) => {
    cvs.width = imgObj.width;
    cvs.height = imgObj.height;
    const ctx2d = cvs.getContext("2d");
    const imgData = new ImageData(new Uint8ClampedArray(imgObj.rgba || imgObj.data), imgObj.width, imgObj.height);
    ctx2d.putImageData(imgData, 0, 0);
    cvs.style.width = zoom === 0 ? "100%" : `${Math.round(imgObj.width * (zoom / 100))}px`;
    cvs.style.imageRendering = zoom >= 150 ? "pixelated" : "auto";
  };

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

  // --- Tab Bar & Panel Containers ---
  const tabDefs = [
    { id: "transform", label: L("1. 位平面浏览 (42 通道)", "1. Plane Browser (42)") },
    { id: "extract", label: L("2. Data Extract (32 位矩阵)", "2. Data Extract (32-Bit)") },
    { id: "frames", label: L("3. 动图帧浏览器", "3. Frame Browser") },
    { id: "combiner", label: L("4. Image Combiner (13 模式)", "4. Image Combiner") },
    { id: "stereogram", label: L("5. Stereogram 立体图求解", "5. Stereogram Solver") },
    { id: "format", label: L("6. 文件结构 / 块分析", "6. File Format") },
  ];
  const tabBar = el("div", { class: "min-tabs", role: "tablist" });
  const tabPanels = new Map();

  // ========== TAB 1: Transform Browser ==========
  const txPanel = el("section");
  const txSel = el("select", null,
    ...transforms.map((t, i) => el("option", { value: String(i) }, `${i + 1}. ${t.label || t.name || t.id}`)),
  );
  const frameSel = el("select", { hidden: true });
  const zoomSel = el("select", null,
    el("option", { value: "0" }, L("适应宽度", "Fit")),
    el("option", { value: "50" }, "50%"),
    el("option", { value: "100", selected: true }, "100%"),
    el("option", { value: "200" }, "200%"),
    el("option", { value: "400" }, "400%"),
  );
  const flipHChk = el("input", { type: "checkbox" });
  const flipVChk = el("input", { type: "checkbox" });
  const diffPrevChk = el("input", { type: "checkbox" });
  const canvas = el("canvas", { style: { maxWidth: "100%", border: "1px solid", display: "block" } });

  const renderPlane = () => {
    const img = getProcessedFrame();
    if (!img) return;
    txIdx = ((txIdx % transforms.length) + transforms.length) % transforms.length;
    txSel.value = String(txIdx);
    const tx = transforms[txIdx];
    try {
      const out = ss.applyStegSolveTransform(img, txIdx);
      drawRgbaToCanvas(canvas, out, zoomPct);
      const flags = [flipH ? "FlipH" : "", flipV ? "FlipV" : "", diffPrev ? "Diff" : ""].filter(Boolean);
      statusOut.textContent = `${out.width}×${out.height} · [${txIdx + 1}/${transforms.length}] ${tx.label || tx.name || tx.id}${frames.length > 1 ? ` · F${frameIdx + 1}/${frames.length}` : ""}${flags.length ? " · " + flags.join("+") : ""}`;
    } catch (e) {
      statusOut.textContent = L("渲染失败：", "Render error: ") + (e?.message || e);
    }
  };

  txSel.addEventListener("change", () => { txIdx = Number(txSel.value) || 0; renderPlane(); });
  frameSel.addEventListener("change", () => { frameIdx = Number(frameSel.value) || 0; renderPlane(); });
  zoomSel.addEventListener("change", () => { zoomPct = Number(zoomSel.value) || 0; renderPlane(); });
  flipHChk.addEventListener("change", () => { flipH = flipHChk.checked; renderPlane(); });
  flipVChk.addEventListener("change", () => { flipV = flipVChk.checked; renderPlane(); });
  diffPrevChk.addEventListener("change", () => { diffPrev = diffPrevChk.checked; renderPlane(); });

  txPanel.append(
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: () => { txIdx--; renderPlane(); } }, "← " + L("上一平面", "Prev")),
      txSel,
      el("button", { type: "button", onclick: () => { txIdx++; renderPlane(); } }, L("下一平面", "Next") + " →"),
      frameSel,
      el("label", null, L("缩放：", "Zoom: "), zoomSel),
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
      }, L("保存当前 PNG", "Save PNG")),
      el("button", {
        type: "button",
        onclick: async () => {
          const img = getProcessedFrame();
          if (!img) return;
          statusOut.textContent = L("正在打包全部 42 个位平面 ZIP...", "Exporting all 42 planes ZIP...");
          try {
            const entries = [];
            for (let i = 0; i < transforms.length; i++) {
              const out = ss.applyStegSolveTransform(img, i);
              const png = await Promise.resolve((ss.imageToPNGCompressed || ss.imageToPNG)(out));
              const safeId = String(transforms[i]?.id || i).replace(/[^a-zA-Z0-9_-]/g, "_");
              entries.push({ name: `${String(i + 1).padStart(2, "0")}_${safeId}.png`, bytes: png });
            }
            const zip = engine.batch.buildZip(entries);
            downloadBytes(zip, `${currentName}-all-42-planes.zip`, "application/zip");
            statusOut.textContent = L(`已导出 ${entries.length} 张位平面 ZIP`, `Exported ${entries.length} planes ZIP`);
          } catch (e) {
            statusOut.textContent = L("批量导出失败：", "Batch export failed: ") + (e?.message || e);
          }
        },
      }, L("批量导出 42 平面 ZIP", "Export All 42 ZIP")),
    ),
    el("div", { style: { overflow: "auto", maxWidth: "100%" } }, canvas),
  );
  tabPanels.set("transform", txPanel);

  // ========== TAB 2: Data Extract (Full 4×8 = 32-Bit Independent Matrix) ==========
  const extractPanel = el("section");
  const bitChecks = { a: [], r: [], g: [], b: [] };
  const matrixEl = el("div", { class: "min-steg-bitmatrix" });
  matrixEl.append(el("strong", null, L("通道 \\ 位", "Ch \\ Bit")));
  for (let b = 7; b >= 0; b--) matrixEl.append(el("strong", null, String(b)));
  for (const [chKey, chLabel] of [["a", "Alpha"], ["r", "Red"], ["g", "Green"], ["b", "Blue"]]) {
    matrixEl.append(el("strong", null, chLabel));
    for (let b = 7; b >= 0; b--) {
      const cb = el("input", {
        type: "checkbox",
        checked: b === 0 && chKey !== "a",
        "data-steg-ch": chKey,
        "data-steg-bit": String(b),
        "aria-label": `${chLabel} bit ${b}`,
      });
      bitChecks[chKey][b] = cb;
      matrixEl.append(el("label", null, cb));
    }
  }
  const setMatrixPreset = (spec) => {
    for (const ch of ["a", "r", "g", "b"]) {
      const active = new Set(spec[ch] || []);
      for (let b = 0; b < 8; b++) bitChecks[ch][b].checked = active.has(b);
    }
  };
  const planeOrderSel = el("select", null,
    ...["RGB", "RBG", "GRB", "GBR", "BRG", "BGR"].map((o) => el("option", { value: o }, o)),
  );
  const orderSel = el("select", null,
    el("option", { value: "msb" }, "MSB First"),
    el("option", { value: "lsb" }, "LSB First"),
  );
  const scanSel = el("select", null,
    el("option", { value: "row" }, L("按行 Row", "Row")),
    el("option", { value: "column" }, L("按列 Column", "Column")),
  );
  const magicHost = el("div");
  const lsbOut = el("pre");
  let lastExtracted = null;

  const renderMagicHits = (bytes) => {
    magicHost.replaceChildren();
    if (!bytes || !bytes.length || typeof ss.findMagicOffsets !== "function") return;
    const hits = ss.findMagicOffsets(bytes, 16);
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

  extractPanel.append(
    el("fieldset", null,
      el("legend", null, L("32 位独立位平面勾选矩阵（支持任意通道与位号组合）", "32-Bit Independent Bit-Plane Matrix")),
      el("div", { class: "min-row" },
        el("button", { type: "button", onclick: () => setMatrixPreset({ r: [0], g: [0], b: [0] }) }, "RGB LSB0"),
        el("button", { type: "button", onclick: () => setMatrixPreset({ r: [0], g: [0], b: [0], a: [0] }) }, "RGBA LSB0"),
        el("button", { type: "button", onclick: () => setMatrixPreset({ r: [0, 1], g: [0, 1], b: [0, 1] }) }, "RGB 0+1"),
        el("button", { type: "button", onclick: () => setMatrixPreset({ a: [0, 1, 2, 3, 4, 5, 6, 7] }) }, "Alpha All"),
        el("button", { type: "button", onclick: () => setMatrixPreset({}) }, L("清空全选", "Clear All")),
      ),
      matrixEl,
      el("div", { class: "min-row" },
        el("label", null, L("通道顺序：", "Plane Order: "), planeOrderSel),
        el("label", null, L("位序：", "Bit Order: "), orderSel),
        el("label", null, L("扫描方向：", "Scan: "), scanSel),
        el("button", {
          type: "button",
          onclick: () => {
            const img = frames[frameIdx] || currentImg;
            if (!img) { lsbOut.textContent = L("请先加载图片。", "Load an image first."); return; }
            try {
              const bits = { a: [], r: [], g: [], b: [] };
              for (const ch of ["a", "r", "g", "b"]) {
                for (let b = 7; b >= 0; b--) {
                  if (bitChecks[ch][b].checked) bits[ch].push(b);
                }
              }
              const res = ss.extractStegSolveData(img, {
                bits,
                order: orderSel.value,
                scan: scanSel.value,
                planeOrder: planeOrderSel.value,
                includeHex: true,
              });
              lastExtracted = res.bytes;
              lsbOut.textContent = L(
                `提取 ${res.bytes.length} 字节（${res.selectedBits} bit/px）\n\n${res.preview}`,
                `Extracted ${res.bytes.length} bytes (${res.selectedBits} bit/px)\n\n${res.preview}`,
              );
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
  tabPanels.set("extract", extractPanel);

  // ========== TAB 3: Frame Browser (APNG / GIF) ==========
  const framesPanel = el("section");
  const frameCanvas = el("canvas", { style: { maxWidth: "100%", border: "1px solid", display: "block" } });
  const frameInfo = el("output");
  const fpsInp = el("input", { type: "number", min: "1", max: "30", value: "6", style: { width: "4rem" } });
  const frameDiffChk = el("input", { type: "checkbox" });
  const playBtn = el("button", { type: "button" }, L("播放", "Play"));
  const delayUnitSel = el("select", { "aria-label": L("帧间隔单位", "Frame delay unit") },
    el("option", { value: "ms" }, L("毫秒 (ms)", "Milliseconds (ms)")),
    el("option", { value: "cs" }, L("厘秒 (cs)", "Centiseconds (cs)")),
  );
  const delayListTa = el("textarea", { rows: "3", readOnly: true, dir: "ltr", "aria-label": L("全部帧间隔", "All frame delays") });
  const delayStatusEl = el("small", { role: "status" }, "");
  const copyDelaysBtn = el("button", {
    type: "button",
    onclick: async () => {
      const txt = delayListTa.value;
      if (!txt) return;
      try {
        await copyText(txt);
        delayStatusEl.textContent = L("已复制", "Copied");
      } catch {
        delayListTa.focus();
        delayListTa.select();
        delayStatusEl.textContent = L("已选中，请手动复制", "Selected. Copy manually.");
      }
    },
  }, L("复制全部间隔", "Copy all delays"));
  const delayPanel = el("fieldset", { hidden: true },
    el("legend", null, L("帧间隔列表", "Frame Delays")),
    el("div", { class: "min-row" }, delayUnitSel, copyDelaysBtn, delayStatusEl),
    delayListTa,
  );
  const updateDelayList = () => {
    delayStatusEl.textContent = "";
    delayListTa.value = (delayUnitSel.value === "cs" ? frameDelaysMs.map((ms) => ms / 10) : frameDelaysMs).join(" ");
  };
  delayUnitSel.addEventListener("change", () => { updateDelayList(); renderFrameView(); });
  const stopPlay = () => {
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    playBtn.textContent = L("播放", "Play");
  };
  const renderFrameView = () => {
    if (!frames.length) { frameInfo.textContent = L("尚未载入图像。", "No image loaded."); return; }
    frameIdx = ((frameIdx % frames.length) + frames.length) % frames.length;
    frameSel.value = String(frameIdx);
    let img = frames[frameIdx];
    if (frameDiffChk.checked && frameIdx > 0 && typeof ss.diffFramesRGBA === "function") {
      img = ss.diffFramesRGBA(frames[frameIdx - 1], img, 4);
    }
    drawRgbaToCanvas(frameCanvas, img, 100);
    const ms = frameDelaysMs[frameIdx] ?? frames[frameIdx]?.delay ?? frames[frameIdx]?.delayMs;
    const dur = ms == null ? "" : (delayUnitSel.value === "cs" ? ` · ${ms / 10} cs` : ` · ${ms} ms`);
    frameInfo.textContent = L(
      `第 ${frameIdx + 1} / ${frames.length} 帧 (${img.width}×${img.height})${dur}`,
      `Frame ${frameIdx + 1} / ${frames.length} (${img.width}×${img.height})${dur}`,
    );
  };
  playBtn.addEventListener("click", () => {
    if (playTimer) { stopPlay(); return; }
    if (frames.length <= 1) return;
    playBtn.textContent = L("暂停", "Pause");
    const fps = Math.max(1, Math.min(30, Number(fpsInp.value) || 6));
    playTimer = setInterval(() => {
      if (!frameCanvas.isConnected) { stopPlay(); return; }
      frameIdx = (frameIdx + 1) % frames.length;
      renderFrameView();
    }, Math.round(1000 / fps));
  });
  frameDiffChk.addEventListener("change", renderFrameView);
  framesPanel.append(
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: () => { stopPlay(); frameIdx--; renderFrameView(); } }, "← " + L("上一帧", "Prev")),
      playBtn,
      el("button", { type: "button", onclick: () => { stopPlay(); frameIdx++; renderFrameView(); } }, L("下一帧", "Next") + " →"),
      el("label", null, "FPS: ", fpsInp),
      el("label", null, frameDiffChk, " ", L("与上一帧差分", "Diff Prev")),
      el("button", {
        type: "button",
        onclick: async () => {
          if (!frames.length) return;
          const entries = [];
          for (let i = 0; i < frames.length; i++) {
            const png = await Promise.resolve((ss.imageToPNGCompressed || ss.imageToPNG)(frames[i]));
            entries.push({ name: `frame_${String(i + 1).padStart(4, "0")}.png`, bytes: png });
          }
          downloadBytes(engine.batch.buildZip(entries), `${currentName}-frames.zip`, "application/zip");
        },
      }, L("导出全部帧 ZIP", "Export All Frames ZIP")),
    ),
    el("p", null, frameInfo),
    frameCanvas,
    delayPanel,
  );
  tabPanels.set("frames", framesPanel);

  // ========== TAB 4: Image Combiner (13 Modes) ==========
  const combPanel = el("section");
  const fileBInp = el("input", { type: "file", accept: "image/*" });
  const combModeSel = el("select", null,
    ...COMBINE_MODE_LABELS.map((lbl, idx) => el("option", { value: String(idx) }, lbl)),
  );
  const combStatus = el("output", null, L("请载入主图（上方）与第二张图（下方）以执行 13 种像素合成。", "Load main image above and 2nd image below to combine."));
  const combCanvas = el("canvas", { style: { maxWidth: "100%", border: "1px solid", display: "block" } });
  const runCombine = () => {
    const imgA = frames[frameIdx] || currentImg;
    if (!imgA || !secondImg) return;
    try {
      const m = Number(combModeSel.value) || 0;
      const out = ss.combineStegSolveImages(imgA, secondImg, m);
      drawRgbaToCanvas(combCanvas, out, 100);
      combStatus.textContent = `${COMBINE_MODE_LABELS[m]} · ${out.width}×${out.height} (${currentName} ⊕ ${secondName})`;
    } catch (e) {
      combStatus.textContent = L("合成失败：", "Combine failed: ") + (e?.message || e);
    }
  };
  fileBInp.addEventListener("change", async () => {
    const f = fileBInp.files?.[0];
    if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const list = await decodeAnyImage(bytes, f);
      secondImg = list[0];
      secondName = f.name;
      runCombine();
    } catch (e) {
      combStatus.textContent = String(e?.message || e);
    }
  });
  combModeSel.addEventListener("change", runCombine);
  combPanel.append(
    el("div", { class: "min-row" },
      el("label", null, L("第二张图像：", "Second Image: "), fileBInp),
      el("label", null, L("合成模式：", "Mode: "), combModeSel),
      el("button", { type: "button", onclick: runCombine }, L("重新合成", "Combine")),
      el("button", {
        type: "button",
        onclick: () => {
          combCanvas.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBytes(new Uint8Array(buf), `${currentName}-combine-${combModeSel.value}.png`, "image/png"));
          });
        },
      }, L("保存合成图 PNG", "Save Combined PNG")),
    ),
    el("p", null, combStatus),
    combCanvas,
  );
  tabPanels.set("combiner", combPanel);

  // ========== TAB 5: Stereogram Solver ==========
  const stereoPanel = el("section");
  const stereoRange = el("input", { type: "range", min: "1", max: "400", value: "40" });
  const stereoNum = el("input", { type: "number", min: "1", max: "2000", value: "40", style: { width: "5rem" } });
  const stereoStatus = el("output");
  const stereoCanvas = el("canvas", { style: { maxWidth: "100%", border: "1px solid", display: "block" } });
  const runStereo = (offsetVal) => {
    const img = frames[frameIdx] || currentImg;
    if (!img) return;
    const maxOff = Math.max(1, img.width - 1);
    stereoRange.max = String(maxOff);
    stereoNum.max = String(maxOff);
    const off = Math.max(1, Math.min(maxOff, Number(offsetVal) || 1));
    stereoRange.value = String(off);
    stereoNum.value = String(off);
    try {
      const out = ss.stereogramXor(img, off);
      drawRgbaToCanvas(stereoCanvas, out, 100);
      stereoStatus.textContent = L(`Stereogram 水平位移 XOR 偏移量：${off} px`, `Stereogram horizontal XOR offset: ${off} px`);
    } catch (e) {
      stereoStatus.textContent = String(e?.message || e);
    }
  };
  stereoRange.addEventListener("input", () => runStereo(stereoRange.value));
  stereoNum.addEventListener("change", () => runStereo(stereoNum.value));
  stereoPanel.append(
    el("div", { class: "min-row" },
      el("label", null, L("水平偏移 (px)：", "Offset (px): "), stereoRange, " ", stereoNum),
      el("button", { type: "button", onclick: () => runStereo(Number(stereoNum.value) - 1) }, "-1"),
      el("button", { type: "button", onclick: () => runStereo(Number(stereoNum.value) + 1) }, "+1"),
      el("button", {
        type: "button",
        onclick: () => {
          stereoCanvas.toBlob((blob) => {
            if (!blob) return;
            blob.arrayBuffer().then((buf) => downloadBytes(new Uint8Array(buf), `${currentName}-stereo-${stereoNum.value}.png`, "image/png"));
          });
        },
      }, L("保存结果 PNG", "Save PNG")),
    ),
    el("p", null, stereoStatus),
    stereoCanvas,
  );
  tabPanels.set("stereogram", stereoPanel);

  // ========== TAB 6: File Format / Chunks ==========
  const fmtPanel = el("section");
  const fmtOut = el("div");
  const runFormatAnalysis = async () => {
    if (!currentRawBytes) {
      fmtOut.replaceChildren(el("p", null, L("请先载入图像文件以解析块结构、EXIF、尾部附加数据与魔数。", "Load an image file to inspect chunks, EXIF, trailing data and magic.")));
      return;
    }
    fmtOut.replaceChildren(el("p", null, L("正在分析文件结构...", "Analyzing file format...")));
    try {
      const [fa, ia] = await Promise.all([
        engine.smart.loadFileAnalysis(),
        engine.smart.loadImageAnalysis(),
      ]);
      const baseRep = fa.analyzeFile(currentRawBytes, currentFileName);
      const imgRep = typeof ia.analyzeImageAsync === "function"
        ? await ia.analyzeImageAsync(currentRawBytes, currentFileName, baseRep)
        : (typeof ia.analyzeImage === "function" ? ia.analyzeImage(currentRawBytes, currentFileName, baseRep) : null);
      const sections = [...(baseRep?.sections || []), ...(imgRep?.sections || [])];
      if (!sections.length) {
        fmtOut.replaceChildren(el("pre", null, JSON.stringify({ baseRep, imgRep }, null, 2)));
        return;
      }
      fmtOut.replaceChildren(
        ...sections.map((sec) => el("details", { open: sec.level === "warn" || sec.level === "hit" },
          el("summary", null, `${sec.title || L("分段", "Section")}${sec.level ? ` [${sec.level}]` : ""}`),
          el("pre", null, typeof sec.body === "string" ? sec.body : JSON.stringify(sec.body, null, 2)),
        )),
      );
    } catch (e) {
      fmtOut.replaceChildren(el("p", null, L("分析失败：", "Analysis failed: ") + (e?.message || e)));
    }
  };
  fmtPanel.append(
    el("div", { class: "min-row" },
      el("button", { type: "button", onclick: runFormatAnalysis }, L("重新分析文件结构", "Re-analyze File Format")),
    ),
    fmtOut,
  );
  tabPanels.set("format", fmtPanel);

  // --- Switch Tabs ---
  const syncTabs = () => {
    if (activeTab !== "frames") stopPlay();
    tabBar.replaceChildren(
      ...tabDefs.map((t) => el("button", {
        type: "button",
        role: "tab",
        "aria-selected": String(activeTab === t.id),
        onclick: () => {
          activeTab = t.id;
          syncTabs();
          if (t.id === "frames") renderFrameView();
          else if (t.id === "combiner") runCombine();
          else if (t.id === "stereogram") runStereo(stereoNum.value);
          else if (t.id === "format") runFormatAnalysis();
        },
      }, t.label)),
    );
    for (const [id, panel] of tabPanels.entries()) {
      panel.hidden = id !== activeTab;
    }
  };

  const loadBytes = async (bytes, name = "image.png", fallbackBlob = null) => {
    currentRawBytes = bytes;
    currentFileName = String(name || "image.png");
    currentName = currentFileName.replace(/\.[^.]+$/, "");
    try {
      const { frames: list, decoded } = await decodeAnyImage(bytes, fallbackBlob);
      frames = list;
      frameDelaysMs = [];
      delayUnitSel.value = "ms";
      if (decoded?.format === "apng" && typeof apngMod?.apngTiming === "function") {
        try {
          const timing = apngMod.apngTiming(bytes);
          if (timing?.delays?.length === frames.length) frameDelaysMs = timing.delays;
        } catch { /* ignore incomplete timing metadata */ }
      } else if (decoded?.format === "gif" && !decoded.note && !decoded.truncated) {
        frameDelaysMs = frames.map((f) => f.delay);
      }
      delayPanel.hidden = !frameDelaysMs.length;
      updateDelayList();
      currentImg = frames[0];
      frameIdx = 0;
      frameSel.hidden = frames.length <= 1;
      frameSel.replaceChildren(...frames.map((_, i) => el("option", { value: String(i) }, L(`帧 ${i + 1}/${frames.length}`, `Frame ${i + 1}/${frames.length}`))));
      txIdx = 0;
      renderPlane();
      if (activeTab === "frames") renderFrameView();
      else if (activeTab === "combiner") runCombine();
      else if (activeTab === "stereogram") runStereo(stereoNum.value);
      else if (activeTab === "format") runFormatAnalysis();
    } catch (e) {
      statusOut.textContent = L("图像解码失败：", "Decode failed: ") + (e?.message || e);
    }
  };

  fileInp.addEventListener("change", async () => {
    const f = fileInp.files?.[0];
    if (!f) return;
    await loadBytes(new Uint8Array(await f.arrayBuffer()), f.name, f);
  });

  // Drag-and-drop image anywhere onto StegSolve workbench
  const dropZone = el("div", { class: "min-card" });
  dropZone.addEventListener("dragover", (e) => { e.preventDefault(); });
  dropZone.addEventListener("drop", async (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    await loadBytes(new Uint8Array(await f.arrayBuffer()), f.name, f);
  });

  // Arrow keys for fast plane stepping when on Transform tab
  dropZone.tabIndex = 0;
  dropZone.addEventListener("keydown", (e) => {
    if (!currentImg) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (activeTab === "transform") {
      if (e.key === "ArrowLeft") { e.preventDefault(); txIdx--; renderPlane(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); txIdx++; renderPlane(); }
    } else if (activeTab === "frames" && frames.length > 1) {
      if (e.key === "ArrowLeft") { e.preventDefault(); stopPlay(); frameIdx--; renderFrameView(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stopPlay(); frameIdx++; renderFrameView(); }
    }
  });

  dropZone.append(
    el("div", { class: "min-row" },
      el("label", null, L("载入图像（支持拖放）：", "Load Image (or drag & drop): "), fileInp),
    ),
    el("p", null, statusOut),
    tabBar,
    txPanel,
    extractPanel,
    framesPanel,
    combPanel,
    stereoPanel,
    fmtPanel,
  );
  host.append(dropZone);
  syncTabs();

  // Consume any pending image sent from #/inspect Triage tab
  const pending = engine.views.special.takePendingStegSolve?.();
  if (pending && pending.bytes) {
    await loadBytes(pending.bytes, pending.name);
  }
}

/* CSV uses the same schema, runner and product exports as the main workbench. */
export function renderCsvBatchSection(host, op, dir, baseParams, { asPanel = false } = {}) {
  const container = asPanel
    ? el("div", { class: "min-csv" })
    : el("details", { class: "min-csv" }, el("summary", null,
        L("CSV 表格批量任务（逐行参数 / 完整产物 ZIP）", "CSV Table Batch Runner (Per-Row Params & ZIP Artifacts)")));
  const schema = engine.batch.schemaForOp(op);
  const csvTa = el("textarea", { rows: "6", spellcheck: "false", placeholder: L("粘贴 CSV，或点击「生成模板」", "Paste CSV or click Template") });
  const timeoutInp = el("input", { type: "number", min: "1", max: "3600", value: "30", style: { width: "5rem" } });
  const bomChk = el("input", { type: "checkbox", checked: true });
  const statusOut = el("output", { class: "min-csv-status" });
  const fileOut = el("p", { class: "min-csv-files" });
  const outWrap = el("div", { class: "min-table-wrap" });
  const csvInput = el("input", { type: "file", accept: ".csv,text/csv", class: "min-csv-input" });
  const filesInput = el("input", { type: "file", multiple: true, class: "min-csv-files-input" });
  const directoryInput = el("input", { type: "file", multiple: true, webkitdirectory: true, class: "min-csv-dir-input" });
  const files = new Map();
  let lastRun = null;
  let results = [], runner = null, generation = 0;
  const showError = e => { statusOut.textContent = String(e?.message || e); };
  const setCsv = async file => {
    const token = ++generation;
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (token === generation && host.isConnected) { csvTa.value = text; results = []; lastRun = null; statusOut.textContent = file.name; }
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
      lastRun = null;
    } catch (e) { showError(e); }
  };
  filesInput.addEventListener("change", () => addFiles(filesInput.files));
  directoryInput.addEventListener("change", () => addFiles(directoryInput.files));
  container.addEventListener("dragover", e => { e.preventDefault(); });
  container.addEventListener("drop", async e => {
    e.preventDefault();
    if (runner) return;
    const dropped = Array.from(e.dataTransfer?.files || []);
    const csv = dropped.find(f => /\.csv$/i.test(f.name));
    if (csv) await setCsv(csv);
    await addFiles(dropped.filter(f => f !== csv));
  });
  const template = () => engine.batch.buildTemplate(schema).csv;
  const templateBtn = el("button", { type: "button", onclick: () => { csvTa.value = template(); results = []; lastRun = null; statusOut.textContent = L("已生成模板", "Template generated"); } }, L("生成模板", "Template"));
  const downloadBtn = el("button", { type: "button", onclick: () => downloadText((bomChk.checked ? "\uFEFF" : "") + template(), `${op.id}-batch-template.csv`, "text/csv;charset=utf-8") }, L("下载模板", "Download Template"));
  const precheckBtn = el("button", {
    type: "button",
    onclick: () => {
      try {
        const parsed = engine.batch.tasksFromCsv(csvTa.value, schema, { ops: engine.batch.verifiedOps, files });
        if (parsed.errors.length) {
          statusOut.textContent = L(`预检发现 ${parsed.errors.length} 项错误：\n`, `Preflight found ${parsed.errors.length} error(s):\n`)
            + parsed.errors.map((e) => `行 ${e.line ?? e.row ?? "?"} [${e.code}]: ${e.message}`).join("；");
        } else {
          statusOut.textContent = L(`预检通过：共 ${parsed.tasks.length} 条可执行任务。`, `Preflight OK: ${parsed.tasks.length} executable task(s).`);
        }
      } catch (e) { showError(e); }
    },
  }, L("预检 CSV", "Pre-check"));
  const cancelBtn = el("button", { type: "button", disabled: true, onclick: () => runner?.cancel() }, L("取消", "Cancel"));
  const isVerified = engine.batch.verifiedOps.includes(op.id);
  const runBtn = el("button", {
    type: "button",
    disabled: !isVerified,
    onclick: async () => {
      if (runner) return;
      try {
        const parsed = engine.batch.tasksFromCsv(csvTa.value, schema, { ops: engine.batch.verifiedOps, files });
        if (parsed.errors.length) { results = []; lastRun = null; throw new Error(parsed.errors.map(e => `${e.code}: ${e.message}`).join('\n')); }
        if (!parsed.tasks.length) throw new Error(L("没有可执行行", "No executable rows"));
        const timeoutSec = Math.max(1, Math.min(3600, Number(timeoutInp.value) || 30));
        runner = engine.batch.createBatchTaskRunner({ timeoutMs: timeoutSec * 1000 });
        cancelBtn.disabled = false;
        runBtn.disabled = true;
        filesInput.disabled = directoryInput.disabled = csvInput.disabled = csvTa.disabled = templateBtn.disabled = downloadBtn.disabled = precheckBtn.disabled = true;
        const run = await runner.run(parsed.tasks, { onProgress: p => { if (host.isConnected) statusOut.textContent = `${p.index + 1}/${parsed.tasks.length}`; } });
        if (!host.isConnected) return;
        lastRun = run;
        results = run.results;
        statusOut.textContent = L(`完成：${results.filter(r => r.status === 'ok').length}/${results.length} 成功`, `Done: ${results.filter(r => r.status === 'ok').length}/${results.length} succeeded`);
        outWrap.replaceChildren(el("table", null, el("thead", null, el("tr", null,
          el("th", null, "taskId"), el("th", null, L("状态", "Status")), el("th", null, L("输出 / 文件", "Output / Files")))),
          el("tbody", null, ...results.map(r => el("tr", { 'data-task-status': r.status }, el("td", null, r.taskId), el("td", null, r.status),
            el("td", null, el("code", null, String(r.error?.message || r.text || '').slice(0, 240)),
              ...(r.warnings || []).map(message => el('p', { role: 'status' }, message)),
              ...r.files.map(f => el("button", { type: "button", onclick: () => downloadBytes(f.bytes, f.name, f.mime) }, `${f.name} (${f.bytes.length})`))))))));
      } catch (e) { showError(e); }
      finally {
        runner?.dispose(); runner = null; cancelBtn.disabled = true; runBtn.disabled = !isVerified;
        filesInput.disabled = directoryInput.disabled = csvInput.disabled = csvTa.disabled = templateBtn.disabled = downloadBtn.disabled = precheckBtn.disabled = false;
      }
    },
  }, L("执行 CSV 批处理", "Run CSV Batch"));
  const exports = el("div", { class: "min-row" },
    el("label", null, bomChk, " ", L("CSV 含 UTF-8 BOM（Excel 友好）", "UTF-8 BOM (Excel)")),
    el("button", { type: "button", onclick: () => { if (results.length) downloadText(engine.batch.resultsToCsv(results, { bom: bomChk.checked }), `batch-${op.id}.csv`, "text/csv;charset=utf-8"); } }, L("导出 CSV", "Export CSV")),
    el("button", { type: "button", onclick: () => { if (lastRun) downloadText(JSON.stringify(engine.batch.resultsToJson(lastRun), null, 2), `batch-${op.id}.json`, "application/json;charset=utf-8"); } }, L("导出 JSON", "Export JSON")),
    el("button", { type: "button", onclick: () => { if (!results.length) return; const entries = engine.batch.artifactsToZipEntries(engine.batch.collectArtifacts(results)); if (entries.length) downloadBytes(engine.batch.buildZip(entries), `batch-${op.id}-artifacts.zip`, "application/zip"); } }, L("打包产物 ZIP", "Export ZIP")),
  );
  const supportedDirs = (schema.directions || [dir]).join(" / ");
  container.append(
    el("p", null, L(
      `支持方向：${supportedDirs}。文件行填 inputKind=file、input=所选相对路径，encoding 留空；每行文件产物独立保留。${isVerified ? "" : "（当前算子未列入 CSV 校验白名单，仅支持模板预览）"}`,
      `Directions: ${supportedDirs}. For file rows set inputKind=file, input=relative path, empty encoding.${isVerified ? "" : " (Not in verified CSV whitelist; template preview only)"}`,
    )),
    el("div", { class: "min-row" },
      templateBtn,
      downloadBtn,
      precheckBtn,
      el("label", null, L("单行超时(秒)：", "Row Timeout (s): "), timeoutInp),
      runBtn,
      cancelBtn,
    ),
    el("div", { class: "min-row" },
      el("label", null, L("导入 CSV：", "Import CSV: "), csvInput),
      el("label", null, L("选择文件：", "Select files: "), filesInput),
      el("label", null, L("选择目录：", "Select folder: "), directoryInput),
    ),
    fileOut,
    csvTa,
    exports,
    statusOut,
    outWrap,
  );
  host.append(container);
  return () => { runner?.cancel(); runner?.dispose(); runner = null; };
}

const MIN_RESISTOR_COLOR_ZH = Object.freeze({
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

function formatMinimalRotorSlot(s) {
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

const MIN_HILL_PRESETS = Object.freeze([
  Object.freeze({ key: "GYBNQKURP", alphabet: "", padding: "x", keyFormat: "letters" }),
  Object.freeze({ key: "3 3\n2 5", alphabet: "", padding: "x", keyFormat: "numbers" }),
  Object.freeze({ key: "DDCF", alphabet: "", padding: "x", keyFormat: "letters" }),
]);

function minHillGcd(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) { const t = x % y; x = y; y = t; }
  return x;
}

function minHillDet(mat) {
  const n = mat.length;
  if (n === 1) return mat[0][0];
  if (n === 2) return mat[0][0] * mat[1][1] - mat[0][1] * mat[1][0];
  const a = mat.map((r) => r.slice());
  let sign = 1n;
  let prev = 1n;
  for (let k = 0; k < n - 1; k++) {
    if (a[k][k] === 0n) {
      let sw = -1;
      for (let i = k + 1; i < n; i++) if (a[i][k] !== 0n) { sw = i; break; }
      if (sw < 0) return 0n;
      [a[k], a[sw]] = [a[sw], a[k]];
      sign = -sign;
    }
    const piv = a[k][k];
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) {
        a[i][j] = (a[i][j] * piv - a[i][k] * a[k][j]) / prev;
      }
    }
    prev = piv;
  }
  return sign * a[n - 1][n - 1];
}

function minHillParseKey(key, alphabet = "") {
  const az = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (alphabet) {
    const chars = [...alphabet];
    if (chars.length < 2 || new Set(chars).size !== chars.length) throw new Error("Invalid custom alphabet");
    const idxMap = new Map(chars.map((ch, i) => [ch, i]));
    const nums = [...String(key ?? "")].map((ch) => {
      const idx = idxMap.get(ch);
      if (idx === undefined) throw new Error(`Character "${ch}" not in alphabet`);
      return idx;
    });
    const n = Math.round(Math.sqrt(nums.length));
    if (n * n !== nums.length || n < 2 || n > 6) throw new Error("Key length must be N² (N in 2..6)");
    return {
      matrix: Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n)),
      size: n,
      modulus: chars.length,
      keyFormat: "alphabet",
    };
  }
  const trimmed = String(key ?? "").trim();
  if (!trimmed) throw new Error("Hill key cannot be empty");
  const hasDigits = /\d/.test(trimmed);
  const hasLetters = /[A-Za-z]/.test(trimmed);
  if (hasDigits && hasLetters) throw new Error("Cannot mix digits and letters in Hill key");
  if (hasDigits) {
    const tokens = trimmed.replace(/[[\]]/g, " ").split(/[\s,;]+/).filter(Boolean);
    const nums = tokens.map((tok) => {
      if (!/^\d+$/.test(tok)) throw new Error(`Invalid number "${tok}"`);
      const v = Number(tok);
      if (v < 0 || v >= 26) throw new Error(`Value ${v} out of 0..25`);
      return v;
    });
    const n = Math.round(Math.sqrt(nums.length));
    if (n * n !== nums.length || n < 2 || n > 6) throw new Error("Key must contain N² integers (N in 2..6)");
    return {
      matrix: Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n)),
      size: n,
      modulus: 26,
      keyFormat: "numbers",
    };
  }
  const clean = trimmed.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]+$/.test(clean)) throw new Error("Hill letter key may only contain A-Z");
  const nums = [...clean].map((ch) => az.indexOf(ch));
  const n = Math.round(Math.sqrt(nums.length));
  if (n * n !== nums.length || n < 2 || n > 6) throw new Error("Hill key length must be N² (N in 2..6)");
  return {
    matrix: Array.from({ length: n }, (_, r) => nums.slice(r * n, (r + 1) * n)),
    size: n,
    modulus: 26,
    keyFormat: "letters",
  };
}

function minHillInspect(matrix, alphabet = "") {
  const mod = alphabet ? [...alphabet].length : 26;
  const n = matrix.length;
  const bigMat = matrix.map((r) => r.map((v) => BigInt(v)));
  const mBig = BigInt(mod);
  const det = minHillDet(bigMat);
  const detMod = Number(((det % mBig) + mBig) % mBig);
  const gcd = Number(minHillGcd(BigInt(detMod), mBig));
  return { size: n, modulus: mod, detMod, gcd, invertible: gcd === 1 };
}

function minHillMatrixToKey(matrix, { alphabet = "", keyFormat = "letters" } = {}) {
  const chars = alphabet ? [...alphabet] : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
  if (alphabet || keyFormat === "alphabet") return matrix.flat().map((v) => chars[v]).join("");
  if (keyFormat === "numbers") return matrix.map((r) => r.join(" ")).join("\n");
  return matrix.flat().map((v) => chars[v]).join("");
}

/**
 * Minimal UI 1:1 mirror of visual contract workbench panels for Rotor Machines (19),
 * Square/Grille/Transposition Ciphers (35), Matrix/K-Map/Graph (18 + Hill), and Physical Tools (15).
 * Pure native HTML + engine.views.special loaders (zero src/ui/* imports).
 */
export async function mountMinimalVisualContractPanel({
  host,
  op,
  getText,
  setText,
  getParams,
  onParamsChange,
}) {
  if (!host || !op?.id) return null;
  const [sqMod, rotMod, matMod, physMod, bgMod] = await Promise.all([
    engine.views.special.loadSquareContracts(),
    engine.views.special.loadRotorContracts(),
    engine.views.special.loadMatrixGraphContracts(),
    engine.views.special.loadPhysicalToolContracts(),
    typeof engine.views.special.loadBoardGridSpecs === "function"
      ? engine.views.special.loadBoardGridSpecs().catch(() => null)
      : Promise.resolve(null),
  ]);
  const isHillBoardGrid = op.id === "hill"
    || Boolean(bgMod?.hasBoardGridAdapter?.(op.id) && bgMod?.getBoardGridSpec?.(op.id)?.sharedPrimitive === "matrix-grid");
  const family = sqMod.hasSquareCipherContract(op.id) ? "square"
    : rotMod.hasRotorMachineContract(op.id) ? "rotor"
      : (matMod.getMatrixGraphSpec(op.id) || isHillBoardGrid) ? "matrix"
        : physMod.getPhysicalToolSpec(op.id) ? "physical"
          : null;
  if (!family) return null;

  const titles = {
    square: L("方阵 / 格栅 / 换位交互可视化", "Square / Grille / Transposition Visualizer"),
    rotor: L("历史转子与机械密码机状态面板", "Historical Rotor & Machine Panel"),
    matrix: L("矩阵 / 卡诺图 / 图论可视化编辑器", "Matrix / K-Map / Graph Editor"),
    physical: L("物理与视觉专用交互输入器", "Physical & Visual Interactive Input"),
  };
  const body = el("div", { class: "min-stack" });
  const det = el("details", { open: true, "data-visual-family": family, "data-visual-op": op.id },
    el("summary", null, titles[family]),
    body,
  );

  let matState = null;
  let physState = null;
  let presetIdx = 0;
  let stencilDraftParams = null;
  let hillFormatPref = null;
  let lastHillSig = null;

  const renderHill = (params, force = false) => {
    const alphabet = typeof params.alphabet === "string" ? params.alphabet : "";
    const rawKey = typeof params.key === "string" && params.key.trim() ? params.key : "GYBNQKURP";
    const sig = JSON.stringify([rawKey, alphabet, hillFormatPref]);
    if (!force && body.childElementCount > 0 && lastHillSig === sig) return;
    lastHillSig = sig;
    body.replaceChildren();
    const parseKeyFn = bgMod?.hillKeyToMatrix || minHillParseKey;
    const inspectFn = bgMod?.inspectHillMatrix || minHillInspect;
    const toKeyFn = bgMod?.hillMatrixToKey || minHillMatrixToKey;

    const bar = el("div", { class: "min-row" },
      el("button", {
        type: "button",
        onclick: () => {
          const list = bgMod?.BOARD_GRID_PRESETS?.hill || MIN_HILL_PRESETS;
          if (!list.length) return;
          const item = list[presetIdx++ % list.length];
          const preset = typeof item === "function" ? item() : item;
          const patch = preset?.params ? { ...preset.params } : { key: preset.key, alphabet: preset.alphabet, padding: preset.padding };
          hillFormatPref = preset?.keyFormat || null;
          lastHillSig = null;
          onParamsChange?.(patch);
          renderHill(getParams ? (getParams() || {}) : patch, true);
        },
      }, L("载入示例", "Load Example")),
    );

    let parsed;
    try {
      parsed = parseKeyFn(rawKey, alphabet);
    } catch (err) {
      body.append(bar, el("small", { "data-hill-status": "error" }, L("密钥矩阵解析告警：", "Hill key error: ") + (err?.message || String(err))));
      return;
    }

    const matrix = parsed.matrix.map((row) => row.slice());
    const n = parsed.size;
    const mod = parsed.modulus;
    const alphaChars = alphabet ? [...alphabet] : [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    let keyFormat = alphabet ? "alphabet" : (hillFormatPref || parsed.keyFormat || "letters");
    if (!alphabet && keyFormat === "alphabet") keyFormat = "letters";

    const statusEl = el("strong", { "data-hill-status": "" });
    const updateStatus = (info) => {
      statusEl.setAttribute("data-hill-status", info.invertible ? "invertible" : "singular");
      statusEl.textContent = info.invertible
        ? L(`${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · 可逆 ✓`, `${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · invertible ✓`)
        : L(`${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · 不可逆 (gcd=${info.gcd})`, `${info.size}×${info.size} mod ${info.modulus} · det≡${info.detMod} · singular (gcd=${info.gcd})`);
    };
    const commitHill = () => {
      try {
        updateStatus(inspectFn(matrix, alphabet));
        const nextKey = toKeyFn(matrix, { alphabet, keyFormat });
        lastHillSig = JSON.stringify([nextKey, alphabet, hillFormatPref]);
        onParamsChange?.({ key: nextKey });
      } catch {}
    };

    for (const dim of [2, 3, 4]) {
      bar.append(el("button", {
        type: "button",
        "aria-pressed": String(n === dim),
        "data-hill-order": String(dim),
        onclick: () => {
          const next = Array.from({ length: dim }, (_, r) =>
            Array.from({ length: dim }, (_, c) => (matrix[r]?.[c] !== undefined ? matrix[r][c] : (r === c ? 1 : 0))),
          );
          try {
            lastHillSig = null;
            onParamsChange?.({ key: toKeyFn(next, { alphabet, keyFormat }) });
            renderHill(getParams ? (getParams() || {}) : params, true);
          } catch {}
        },
      }, `${dim}×${dim}`));
    }
    if (!alphabet) {
      bar.append(el("button", {
        type: "button",
        onclick: () => {
          keyFormat = keyFormat === "numbers" ? "letters" : "numbers";
          hillFormatPref = keyFormat;
          commitHill();
          lastHillSig = null;
          renderHill(getParams ? (getParams() || {}) : params, true);
        },
      }, keyFormat === "numbers" ? L("格式：数字", "Numbers") : L("格式：字母", "Letters")));
    }
    updateStatus(inspectFn(matrix, alphabet));
    bar.append(statusEl);
    body.append(bar);

    const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${n}, minmax(3rem, 4rem))` } });
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const val = matrix[r][c];
      const inp = el("input", {
        type: "text",
        inputmode: "numeric",
        class: "min-game-cell",
        "data-hill-cell": `${r},${c}`,
        value: String(val),
        title: `${val}${alphaChars[val] !== undefined ? ` (${alphaChars[val]})` : ""}`,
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
  };

  const render = () => {
    const liveParams = getParams ? (getParams() || {}) : {};
    if (family === "matrix" && !matMod.getMatrixGraphSpec(op.id) && isHillBoardGrid) {
      renderHill(liveParams);
      return;
    }
    body.replaceChildren();
    if (family === "square") {
      try {
        const spec = sqMod.getSquareCipherContract(op.id);
        const isGrille = spec?.primitive === "grille-stencil";
        if (isGrille && stencilDraftParams && Object.keys(stencilDraftParams).some((k) => String(liveParams[k] ?? "") !== String(stencilDraftParams[k] ?? ""))) {
          stencilDraftParams = null;
        }
        const params = isGrille && stencilDraftParams ? { ...liveParams, ...stencilDraftParams } : liveParams;
        const preview = sqMod.buildPreview(op.id, String(getText ? getText() : ""), params, { allowInvalid: isGrille });
        if (!preview) return;
        const stencil = isGrille
          ? (preview.config?.matrix || preview.matrix || preview.stencil || preview.mask)
          : (preview.stencil || preview.mask);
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
          body.append(el("small", { "data-grille-status": cov.ok ? "valid" : "draft" },
            cov.ok
              ? L(`90° 旋转四象限覆盖 100% 合法${progressTag}`, `90° 4-quadrant coverage: 100% valid${progressTag}`)
              : L(`格栅草稿${progressTag}：${issueDetail}`, `Grille draft${progressTag}: ${issueDetail}`)));
        }
        const squares = Array.isArray(preview.squares) && preview.squares.length
          ? preview.squares
          : (!isGrille && Array.isArray(preview.config?.matrix)
            ? [{ label: "", matrix: preview.config.matrix }]
            : (preview.square ? [preview.square] : []));
        for (const sq of squares.slice(0, 4)) {
          const rows = sq.matrix || sq.grid || sq.rows || [];
          const cols = rows[0]?.length || 0;
          if (!cols) continue;
          const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${cols}, minmax(1.8rem, 2.2rem))` } });
          for (const rArr of rows) for (const ch of rArr) {
            grid.append(el("button", { type: "button", class: "min-game-cell", onclick: () => setText?.(String(getText?.() || "") + String(ch)) }, String(ch)));
          }
          body.append(sq.label ? el("small", null, sq.label) : null, grid);
        }
        if (Array.isArray(stencil) && stencil.length && Array.isArray(stencil[0])) {
          const n = stencil.length;
          const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${n}, minmax(1.9rem, 2.2rem))` } });
          for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            const openHole = Boolean(stencil[r][c]);
            grid.append(el("button", {
              type: "button", class: "min-game-cell", "aria-pressed": String(openHole), "data-grille-cell": `${r},${c}`,
              onclick: () => {
                try {
                  const t = sqMod.toggleStencilCell(op.id, params, r, c);
                  const nextParams = t?.params && typeof t.params === "object"
                    ? t.params
                    : sqMod.serializeConfig(op.id, t.config || t, { allowInvalid: true });
                  if (nextParams && typeof nextParams === "object") {
                    stencilDraftParams = { ...nextParams };
                    onParamsChange?.(nextParams);
                  }
                  render();
                } catch {}
              },
            }, openHole ? "○" : "■"));
          }
          body.append(grid);
        }
        if (Array.isArray(preview.grid) && preview.grid.length && !squares.length && !stencil) {
          body.append(el("pre", null, preview.grid.slice(0, 8).map((r) => r.map((x) => (x == null || x === "" ? "·" : String(x))).join(" ")).join("\n")));
        }
      } catch {
        body.append(el("small", null, L("请检查参数以更新预览。", "Adjust parameters to update preview.")));
      }
    } else if (family === "rotor") {
      try {
        const parsed = rotMod.parseMachineParams(op.id, liveParams);
        const vis = rotMod.describeMachineVisualState(op.id, parsed);
        const row = el("div", { class: "min-row" });
        if (vis?.machineType) row.append(el("strong", null, String(vis.machineType)));
        if (vis?.summary && typeof vis.summary === "string") row.append(el("small", null, vis.summary));
        if (Array.isArray(vis?.banks)) {
          for (const b of vis.banks) {
            if (Array.isArray(b.slots)) {
              for (const s of b.slots) row.append(el("code", null, formatMinimalRotorSlot(s)));
            } else {
              const win = b.window ?? b.windowCyrillic ?? b.windowLatin ?? "";
              row.append(el("code", null, `${b.label || b.id}: ${b.rotor ?? b.value ?? ""}${win ? `[${win}]` : ""}`));
            }
          }
        }
        if (vis?.reflector) {
          const refText = vis.reflector.label ?? vis.reflector.value ?? String(vis.reflector);
          row.append(el("code", null, `UKW: ${refText}`));
        }
        if (Array.isArray(vis?.plugboard?.pairs)) {
          row.append(el("code", null, `Plug (${vis.plugboard.pairs.length}): ${vis.plugboard.pairs.join(" ") || "—"}`));
        } else if (vis?.plugboard?.kind === "punch-card") {
          row.append(el("code", null,
            vis.plugboard.isIdentity
              ? L("穿孔卡：默认", "Card: Default")
              : L(`穿孔卡：${vis.plugboard.activeCount}/${vis.plugboard.contacts}`, `Card: ${vis.plugboard.activeCount}/${vis.plugboard.contacts}`),
          ));
        }
        if (Array.isArray(vis?.wheels)) {
          for (const w of vis.wheels.slice(0, 12)) {
            const wName = w.label || w.name || w.id || "";
            const wVal = w.startLabel ?? w.startIndex ?? w.pos ?? (w.activePinCount != null ? `${w.activePinCount} pins` : "");
            row.append(el("code", null, `${wName}: ${wVal}`));
          }
        }
        if (Array.isArray(vis?.switches)) {
          for (const sw of vis.switches) {
            row.append(el("code", null, `${sw.label || sw.id}: ${sw.position ?? ""}${sw.role ? ` (${sw.role})` : ""}`));
          }
        }
        if (Array.isArray(vis?.tracks)) {
          const alignPair = vis.alignment?.anchorPair || vis.alignment?.zenithPair || "";
          row.append(el("code", null,
            L(`轨道/转盘数：${vis.tracks.length}`, `Tracks/Disks: ${vis.tracks.length}`) + (alignPair ? ` (${alignPair})` : ""),
          ));
        }
        body.append(row);
      } catch (e) {
        body.append(el("small", null, L("配置告警：", "Config warning: ") + (e?.message || String(e))));
      }
    } else if (family === "matrix") {
      const spec = matMod.getMatrixGraphSpec(op.id);
      if (!spec) {
        if (isHillBoardGrid) renderHill(liveParams);
        return;
      }
      if (!matState) {
        try { const raw = String(getText?.() || "").trim(); matState = raw ? matMod.parseMatrixGraph(spec, raw, liveParams) : matMod.defaultMatrixGraphState(spec, liveParams); }
        catch { matState = matMod.defaultMatrixGraphState(spec, liveParams); }
      }
      const commitMat = () => { try { setText?.(matMod.serializeMatrixGraph(spec, matState, liveParams)); } catch {} };
      const bar = el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: () => {
            const list = matMod.MATRIX_GRAPH_PRESETS[spec.tool] || [];
            if (list.length) { const p = list[presetIdx++ % list.length]; matState = typeof p === "function" ? p() : structuredClone(p.state || p); render(); commitMat(); }
          },
        }, L("载入示例", "Load Example")),
      );
      if (spec.archetype === "matrix-grid" && Array.isArray(matState.matrixA)) {
        const rows = matState.matrixA.length, cols = matState.matrixA[0]?.length || 1;
        bar.append(
          el("button", { type: "button", onclick: () => { matState = matMod.resizeMatrixGrid(matState, Math.min(8, rows + 1), cols); render(); commitMat(); } }, L("+行", "+R")),
          el("button", { type: "button", onclick: () => { matState = matMod.resizeMatrixGrid(matState, Math.max(1, rows - 1), cols); render(); commitMat(); } }, L("-行", "-R")),
          el("button", { type: "button", onclick: () => { matState = matMod.resizeMatrixGrid(matState, rows, Math.min(8, cols + 1)); render(); commitMat(); } }, L("+列", "+C")),
          el("button", { type: "button", onclick: () => { matState = matMod.resizeMatrixGrid(matState, rows, Math.max(1, cols - 1)); render(); commitMat(); } }, L("-列", "-C")),
          el("button", { type: "button", onclick: () => { matState = matMod.transposeMatrixGrid(matState); render(); commitMat(); } }, L("转置", "T")),
          el("button", { type: "button", onclick: () => { matState = matMod.identityMatrixGrid(matState, Math.min(rows, cols)); render(); commitMat(); } }, "I"),
        );
        body.append(bar);
        const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `repeat(${cols}, minmax(3rem, 4rem))` } });
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const inp = el("input", { type: "text", class: "min-game-cell", "data-mat-cell": `${r},${c}`, value: String(matState.matrixA[r][c] ?? "0"), oninput: () => { try { matState = matMod.setMatrixCell(matState, r, c, inp.value.trim() || "0"); commitMat(); } catch {} } });
          grid.append(inp);
        }
        body.append(grid);
      } else if (spec.archetype === "kmap-truth" && Array.isArray(matState.cells)) {
        const varCount = matState.varCount || (Array.isArray(matState.vars) ? matState.vars.length : 3);
        const lay = matMod.kmapLayout(varCount, matState.vars);
        const colCodes = lay.colCodes || lay.colLabels || [];
        const rowCodes = lay.rowCodes || lay.rowLabels || [];
        bar.append(el("code", null, matMod.kmapToBooleanExpr(matState, { minimized: true })));
        body.append(bar);
        const grid = el("div", { class: "min-game-grid", style: { gridTemplateColumns: `minmax(2.4rem, 3rem) repeat(${colCodes.length}, minmax(2.2rem, 2.6rem))` } },
          el("small", null, `${lay.rowVars.join("")}\\${lay.colVars.join("")}`),
          ...colCodes.map((cl) => el("small", null, String(cl))),
        );
        matState.cells.forEach((rowArr, r) => {
          grid.append(el("small", null, String(rowCodes[r] ?? "")));
          rowArr.forEach((v, c) => {
            grid.append(el("button", { type: "button", class: "min-game-cell", "data-kmap-cell": `${r},${c}`, onclick: () => { matState = matMod.cycleKmapCell(matState, r, c); render(); commitMat(); } }, String(v)));
          });
        });
        body.append(grid);
      } else {
        body.append(bar);
      }
    } else if (family === "physical") {
      const spec = physMod.getPhysicalToolSpec(op.id);
      if (!physState) physState = physMod.defaultPhysicalToolState(spec, liveParams);
      const commitPhys = () => { try { setText?.(physMod.serializePhysicalTool(spec, physState, liveParams)); } catch {} };
      const bar = el("div", { class: "min-row" },
        el("button", {
          type: "button",
          onclick: () => {
            const list = physMod.PHYSICAL_TOOL_PRESETS[spec.tool] || [];
            if (list.length) { const p = list[presetIdx++ % list.length]; physState = typeof p === "function" ? p() : structuredClone(p.state || p); render(); commitPhys(); }
          },
        }, L("载入示例", "Load Example")),
      );
      if (spec.tool === "d4-resistor" && Array.isArray(physState.bands)) {
        try {
          const ev = physMod.evaluateResistorBands(physState);
          bar.append(el("strong", null, `${physMod.formatOhms(ev.ohms)}${ev.tolerancePct != null ? ` ±${ev.tolerancePct}%` : ""}`));
        } catch {}
        body.append(bar);
        const colors = Object.keys(physMod.IEC_60062_COLORS);
        physState.bands.forEach((col, idx) => {
          body.append(el("div", { class: "min-row" },
            el("small", null, `B${idx + 1}:`),
            ...colors.map((c) => el("button", {
              type: "button", "aria-pressed": String(col === c),
              onclick: () => { try { physState = physMod.setResistorBand(physState, idx, c); render(); commitPhys(); } catch {} },
            }, L(MIN_RESISTOR_COLOR_ZH[c] || c, c))),
          ));
        });
      } else if (spec.tool === "d4-capacitor") {
        try {
          const ev = physMod.evaluateCapacitor(physState);
          const capStr = ev.microfarads >= 1 ? `${ev.microfarads} µF` : (ev.nanofarads >= 1 ? `${ev.nanofarads} nF` : `${ev.picofarads} pF`);
          bar.append(el("strong", null, `${ev.code} · ${capStr}${ev.tolerancePct != null ? ` ±${ev.tolerancePct}%` : ""}`));
        } catch {}
        body.append(bar);
        for (const [slot, lbl] of [["digit1", "D1:"], ["digit2", "D2:"], ["multiplier", "Mul:"]]) {
          body.append(el("div", { class: "min-row" },
            el("small", null, lbl),
            ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => el("button", {
              type: "button", "aria-pressed": String(physState[slot] === d),
              onclick: () => { try { physState = physMod.setCapacitorBand(physState, slot, d); render(); commitPhys(); } catch {} },
            }, String(d))),
          ));
        }
        body.append(el("div", { class: "min-row" },
          el("small", null, "Tol:"),
          ...["", "J", "K", "M", "Z"].map((tol) => el("button", {
            type: "button", "aria-pressed": String((physState.tolerance || "") === tol),
            onclick: () => { try { physState = physMod.setCapacitorBand(physState, "tolerance", tol); render(); commitPhys(); } catch {} },
          }, tol || L("无", "None"))),
        ));
      } else if (spec.tool === "num-soroban") {
        const rods = Array.isArray(physState.columns) ? physState.columns : (Array.isArray(physState.rods) ? physState.rods : []);
        const sv = physMod.sorobanValue(physState);
        const svText = typeof sv === "object" && sv !== null ? (sv.decimal ?? String(sv.numeric ?? "")) : String(sv);
        bar.append(el("strong", null, L("算盘值：", "Value: ") + svText));
        body.append(bar, el("div", { class: "min-row" },
          ...rods.map((rod, idx) => el("span", { class: "min-row" },
            el("button", { type: "button", "aria-pressed": String(Boolean(rod.heaven)), onclick: () => { physState = physMod.toggleSorobanHeaven(physState, idx); render(); commitPhys(); } }, rod.heaven ? "●5" : "○0"),
            el("button", { type: "button", onclick: () => { physState = physMod.setSorobanEarth(physState, idx, ((rod.earth || 0) + 1) % 5); render(); commitPhys(); } }, `+${rod.earth || 0}`),
          )),
        ));
      } else if (spec.tool === "num-dice") {
        const faces = Array.isArray(physState.faces) ? physState.faces : (Array.isArray(physState.dice) ? physState.dice : []);
        body.append(
          bar,
          el("div", { class: "min-row" },
            ...[1, 2, 3, 4, 5, 6].map((f) => el("button", { type: "button", onclick: () => { try { physState = physMod.appendDie(physState, f); render(); commitPhys(); } catch {} } }, `${physMod.DICE_UNICODE[f]} ${f}`)),
          ),
          el("div", { class: "min-row" },
            ...faces.map((f, i) => el("button", { type: "button", onclick: () => { try { physState = physMod.removeDie(physState, i); render(); commitPhys(); } catch {} } }, `${physMod.DICE_UNICODE[f] || f} ×`)),
          ),
        );
      } else if (spec.tool === "num-domino") {
        const tiles = [[0, 0], [1, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 6]];
        body.append(
          bar,
          el("div", { class: "min-row" },
            ...tiles.map(([a, b]) => el("button", { type: "button", onclick: () => { try { physState = physMod.appendDominoTile(physState, a, b); render(); commitPhys(); } catch {} } }, `${physMod.dominoUnicode(a, b)} ${a}-${b}`)),
          ),
          el("div", { class: "min-row" },
            ...(physState.tiles || []).map((t, i) => el("button", { type: "button", onclick: () => { try { physState = physMod.removeDominoTile(physState, i); render(); commitPhys(); } catch {} } }, `${t.a}-${t.b} ×`)),
          ),
        );
      } else if (spec.tool === "dtmf-wav") {
        bar.append(
          el("button", { type: "button", onclick: () => { try { physState = physMod.backspaceDtmfKey(physState); render(); commitPhys(); } catch {} } }, L("退格", "Bksp")),
          el("code", null, (physState.keys || []).join("")),
        );
        body.append(bar, el("div", { class: "min-game-grid", style: { gridTemplateColumns: "repeat(4, minmax(2.2rem, 2.8rem))" } },
          ...physMod.DTMF_KEYPAD_LAYOUT.flat().map((k) => el("button", { type: "button", class: "min-game-cell", onclick: () => { try { physState = physMod.pressDtmfKey(physState, k); render(); commitPhys(); } catch {} } }, k)),
        ));
      } else if (spec.tool === "music-notation" || spec.tool === "music-info" || spec.tool === "d3-midi" || spec.tool === "e3-staff") {
        const piano = physMod.buildTwoOctavePiano(4, false);
        body.append(bar, el("div", { class: "min-row" },
          ...piano.map((k) => {
            const noteLabel = k.noteName ?? k.name ?? "";
            return el("button", {
              type: "button",
              onclick: () => {
                if (spec.tool === "e3-staff") {
                  try { physState = physMod.appendStaffNote(physState, k.midi, 4, "sharp"); render(); commitPhys(); } catch {}
                } else {
                  setText?.(noteLabel);
                }
              },
            }, noteLabel);
          }),
        ));
        if (spec.tool === "e3-staff" && Array.isArray(physState.notes)) {
          body.append(el("div", { class: "min-row" },
            ...physState.notes.map((n, i) => el("button", { type: "button", onclick: () => { try { physState = physMod.removeStaffNote(physState, i); render(); commitPhys(); } catch {} } }, `${physMod.midiToNoteName(n.midi, n.accidental === "flat")} ×`)),
          ));
        }
      } else if (spec.tool === "color" || spec.tool === "color-info" || spec.tool === "d2-color") {
        const rgbObj = physState.rgb || { r: physState.r ?? 66, g: physState.g ?? 133, b: physState.b ?? 244 };
        const hex = physMod.rgbToHex(rgbObj);
        const hexOut = el("code", null, hex);
        const picker = el("input", {
          type: "color", value: hex,
          oninput: () => {
            const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(picker.value);
            if (m) {
              physState = physMod.setColorRgb(physState, parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
              hexOut.textContent = picker.value.toUpperCase();
              commitPhys();
            }
          },
        });
        bar.append(el("label", null, L("选色：", "Color:"), picker), hexOut);
        if (spec.tool === "d2-color" && physState.wavelengthNm) bar.append(el("small", null, `${physState.wavelengthNm} nm`));
        body.append(bar);
      } else if (spec.tool === "d4-barcode1d") {
        try {
          const info = physMod.computeBarcode1dPreview(physState);
          bar.append(el("code", null, `${info.sym.toUpperCase()}: ${info.fullData} (chk ${info.checkDigit})`));
        } catch {}
        body.append(bar);
      } else if (spec.tool === "d1-cadran" && Array.isArray(physState.wheels)) {
        body.append(bar, el("div", { class: "min-row" },
          ...physState.wheels.map((val, idx) => el("span", { class: "min-row" },
            el("small", null, `D${idx + 1}:`),
            el("button", {
              type: "button",
              onclick: () => {
                physState = physMod.rotateCadranWheel(physState, idx + 1, -1);
                try { onParamsChange?.({ key: physMod.cadranKeyString(physState.wheels, "letters") }); } catch {}
                render(); commitPhys();
              },
            }, "−"),
            el("strong", null, String(val)),
            el("button", {
              type: "button",
              onclick: () => {
                physState = physMod.rotateCadranWheel(physState, idx + 1, 1);
                try { onParamsChange?.({ key: physMod.cadranKeyString(physState.wheels, "letters") }); } catch {}
                render(); commitPhys();
              },
            }, "+"),
          )),
        ));
      } else {
        body.append(bar);
      }
    }
  };

  render();
  host.append(det);
  return { element: det, family, sync: render, dispose() { det.remove(); } };
}
