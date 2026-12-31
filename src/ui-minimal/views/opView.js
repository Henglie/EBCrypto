/*
 * src/ui-minimal/views/opView.js — Thin native Operation Workbench (1:1 spatial parity with index.html).
 * Fixes MT886 root causes:
 *   - Default 1:2 (config : data) layout
 *   - Unified "日"-shaped IO box with ONLY Run + Swap embedded in the draggable middle seam (zero extra big buttons)
 *   - Zero always-visible 6-item I/O coding bar on the left; zero header-tail button row
 *   - Parameter byte/bit size in hover title tooltip (never inline wrapping labels)
 *   - Single "科普与示例" heading + same-row "始终展开科普" checkbox
 */
import {
  engine,
  controllers,
  h,
  L,
  tKey,
  opTitle,
  navigate,
  formatBytes,
  STORAGE_KEYS,
} from '../dom.js';
import { syncFavoritesList } from '../shell.js';
import { isAdvancedParameter, nonDefaultParameters } from '../../engine/workbenchPresentation.js';

function attachVerticalResizer(handle, targetEl, defaultHeight = 220) {
  if (!handle || !targetEl) return;
  let dragging = false;
  let startY = 0;
  let startH = defaultHeight;
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, select, label')) return;
    dragging = true;
    startY = e.clientY;
    startH = targetEl.getBoundingClientRect().height || defaultHeight;
    handle.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  });
  handle.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const hPx = Math.max(100, Math.min(720, Math.round(startH + (e.clientY - startY))));
    targetEl.style.height = `${hPx}px`;
  });
  const stop = () => { dragging = false; };
  handle.addEventListener('pointerup', stop);
  handle.addEventListener('pointercancel', stop);
  handle.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, a, input, select, label')) return;
    targetEl.style.removeProperty('height');
  });
}

function buildParamControl(param, value, onChange) {
  const id = `min_p_${param.key}`;
  const labelText = engine.i18n.tParam ? engine.i18n.tParam(param.label || param.key) : (param.label || param.key);

  if (param.type === 'bool' || param.type === 'boolean' || param.type === 'checkbox') {
    const input = h('input', {
      type: 'checkbox',
      id,
      checked: Boolean(value),
      onchange: () => onChange(param.key, Boolean(input.checked)),
    });
    return h('div', { class: 'min-param-field inline' }, h('label', { for: id }, labelText), input);
  }

  if (param.type === 'select' && Array.isArray(param.options)) {
    const sel = h('select', {
      id,
      onchange: () => onChange(param.key, sel.value),
    }, ...param.options.map((opt) => {
      const val = typeof opt === 'object' ? opt.value : opt;
      const lbl = typeof opt === 'object' ? (opt.label || opt.value) : String(opt);
      return h('option', { value: String(val), selected: String(val) === String(value) }, lbl);
    }));
    return h('div', { class: 'min-param-field' }, h('label', { for: id }, labelText), sel);
  }

  if (param.type === 'number') {
    const inp = h('input', {
      type: 'number',
      id,
      value: value ?? '',
      min: param.min ?? null,
      max: param.max ?? null,
      step: param.step ?? null,
      oninput: () => onChange(param.key, inp.value === '' ? '' : Number(inp.value)),
    });
    return h('div', { class: 'min-param-field' }, h('label', { for: id }, labelText), inp);
  }

  const isLong = param.type === 'textarea' || param.multiline;
  const ctrl = h(isLong ? 'textarea' : 'input', {
    ...(isLong ? { rows: 3 } : { type: 'text' }),
    id,
    value: String(value ?? ''),
    placeholder: param.placeholder || '',
    title: formatBytes(value ?? ''),
    oninput: () => {
      ctrl.title = formatBytes(ctrl.value);
      onChange(param.key, ctrl.value);
    },
  }, isLong ? String(value ?? '') : null);
  return h('div', { class: 'min-param-field' }, h('label', { for: id }, labelText), ctrl);
}

export async function renderOpView(host, opId, query) {
  const opCtrl = controllers.routes.op;
  const dirParam = query?.get('dir') || null;
  const opened = await opCtrl.open(opId, { dir: dirParam });
  if (!opened.ok) {
    host.replaceChildren(
      h('section', { class: 'min-section' },
        h('h1', null, L(`未找到算子：${opId}`, `Operation Not Found: ${opId}`)),
        h('p', null, h('a', { href: '#/home' }, L('返回首页', 'Back to Home'))),
      ),
    );
    return;
  }

  const st = opCtrl.getState();
  const op = engine.getOp(st.opId || opId);
  const ioMode = op.io || op.ioMode || st.spec?.ioMode || 'text';
  const hasNoInput = ioMode === 'none' || op.inputMode === 'none' || st.spec?.inputMode === 'none';
  const hasFields = Array.isArray(op.fields) && op.fields.length > 0;
  const directions = st.spec?.directions || [];

  // Header: Title + Star favorite toggle (zero extra header-tail button clutter)
  const isFav = () => controllers.navigation.isFavorite(op.id);
  const favBtn = h('button', {
    type: 'button',
    'aria-pressed': String(isFav()),
    title: L('收藏 / 取消收藏', 'Toggle Favorite'),
    onclick: () => {
      controllers.navigation.toggleFavorite(op.id);
      favBtn.setAttribute('aria-pressed', String(isFav()));
      favBtn.textContent = isFav() ? '★' : '☆';
      syncFavoritesList();
    },
  }, isFav() ? '★' : '☆');

  const descKey = `op.${op.id}.desc`;
  const descRaw = engine.i18n.t(descKey);
  const descText = descRaw && descRaw !== descKey ? descRaw : (op.desc || '');

  // Family siblings switcher
  const famOps = op.family && engine.getFamilyGroup ? engine.getFamilyGroup(op.family) : [];
  const familyRow = famOps.length > 1
    ? h('div', { class: 'min-seg-row', role: 'group', 'aria-label': L('同族算法', 'Algorithm Family') },
        ...famOps.slice(0, 12).map((sib) => h('button', {
          type: 'button',
          'aria-pressed': String(sib.id === op.id),
          onclick: () => navigate(`#/op/${encodeURIComponent(sib.id)}`),
        }, opTitle(sib))),
      )
    : null;

  // Direction switcher
  let currentDir = st.dir;
  const dirRow = directions.length > 1
    ? h('div', { class: 'min-seg-row', role: 'group', 'aria-label': L('方向', 'Direction') },
        ...directions.map((d) => h('button', {
          type: 'button',
          'aria-pressed': String(d.direction === currentDir),
          onclick: (e) => {
            currentDir = d.direction;
            opCtrl.setDirection(currentDir);
            for (const b of dirRow.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === e.currentTarget));
            runBtn.textContent = currentDir === 'encode' ? L('编码', 'Encode') : L('解码', 'Decode');
            runOp();
          },
        }, d.direction === 'encode' ? L('编码', 'Encode') : L('解码', 'Decode'))),
      )
    : null;

  // Parameters with Progressive Disclosure (skip uiHidden mirrored slots)
  const paramsList = (Array.isArray(op.params) ? op.params : []).filter((p) => !p.uiHidden);
  const commonParams = [];
  const advancedParams = [];
  for (const p of paramsList) {
    if (isAdvancedParameter(op, p)) advancedParams.push(p);
    else commonParams.push(p);
  }

  const onParamChange = (k, v) => {
    opCtrl.setParam(k, v);
  };

  const paramBox = (commonParams.length || advancedParams.length)
    ? h('div', { class: 'min-params' },
        ...commonParams.map((p) => buildParamControl(p, st.params[p.key], onParamChange)),
        advancedParams.length
          ? h('details', { class: 'min-disclosure', open: false },
              h('summary', null, L(`高级参数（${advancedParams.length}）`, `Advanced Parameters (${advancedParams.length})`)),
              h('div', { class: 'min-disclosure-body' },
                ...advancedParams.map((p) => buildParamControl(p, st.params[p.key], onParamChange)),
              ),
            )
          : null,
      )
    : null;

  // Separate, clearly-structured I/O Encoding disclosure (never mixed with algorithm parameters)
  const IO_VIEWS = [
    ['text', L('文本', 'Text')],
    ['hex', 'Hex'],
    ['base64', 'Base64'],
    ['bin', L('二进制', 'Binary')],
  ];
  const IO_CHARSETS = [
    ['utf-8', 'UTF-8'],
    ['gbk', 'GBK / GB18030'],
    ['latin1', 'Latin-1'],
  ];
  const makeIoSelect = (label, opts, curVal, onPick) => {
    const sel = h('select', { onchange: () => onPick(sel.value) },
      ...opts.map(([v, lbl]) => h('option', { value: v, selected: v === curVal }, lbl)));
    return h('div', { class: 'min-param-field' }, h('label', null, label), sel);
  };
  const ioState = st.io || { inputView: 'text', inputCharset: 'utf-8', outputView: 'text', outputCharset: 'utf-8' };
  const ioCodingDetails = h('details', { class: 'min-disclosure', id: 'minIoCodingDetails', open: false },
    h('summary', null, L('输入输出编码（I/O）', 'I/O Encoding')),
    h('div', { class: 'min-disclosure-body' },
      !hasNoInput ? h('fieldset', { class: 'min-io-group' },
        h('legend', null, L('输入编码', 'Input Encoding')),
        makeIoSelect(L('输入视图', 'Input View'), IO_VIEWS, ioState.inputView, (v) => opCtrl.setIo({ inputView: v })),
        makeIoSelect(L('输入字符集', 'Input Charset'), IO_CHARSETS, ioState.inputCharset, (v) => opCtrl.setIo({ inputCharset: v })),
      ) : null,
      h('fieldset', { class: 'min-io-group' },
        h('legend', null, L('输出编码', 'Output Encoding')),
        makeIoSelect(L('输出视图', 'Output View'), IO_VIEWS, ioState.outputView, (v) => opCtrl.setIo({ outputView: v })),
        makeIoSelect(L('输出字符集', 'Output Charset'), IO_CHARSETS, ioState.outputCharset, (v) => opCtrl.setIo({ outputCharset: v })),
      ),
    ),
  );

  // Input & Output areas inside unified "日"-shaped box
  const inArea = h('textarea', {
    class: 'min-io-area',
    id: 'minIoIn',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'input',
    'aria-label': L('输入', 'Input'),
    placeholder: L('输入待处理内容…', 'Enter input...'),
  }, st.input || '');

  const outArea = h('textarea', {
    class: 'min-io-area',
    id: 'minIoOut',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'output',
    'aria-label': L('输出', 'Output'),
    readonly: true,
    placeholder: L('输出结果将显示在这里…', 'Output appears here...'),
  }, st.output || '');

  const inMeta = h('small', null, L('输入', 'Input'));
  const outMeta = h('small', null, L('输出', 'Output'));
  const statusEl = h('span', { role: 'status', 'aria-live': 'polite' }, '');
  const mediaPreview = h('div', { class: 'min-row' });

  const fieldInputs = new Map();
  const fieldContainer = hasFields
    ? h('div', { class: 'min-fields-grid' },
        ...op.fields.map((f) => {
          const ta = h('textarea', {
            class: 'min-field-area',
            rows: 5,
            placeholder: f.placeholder || '',
            oninput: () => {
              if (op.fieldsMode === 'slots') opCtrl.setField(f.key, ta.value);
            },
          });
          fieldInputs.set(f.key, ta);
          return h('div', { class: 'min-param-field' }, h('label', null, f.label || f.key), ta);
        }),
      )
    : null;

  const updateMeta = () => {
    const inLen = hasFields
      ? [...fieldInputs.values()].reduce((s, ta) => s + ta.value.length, 0)
      : inArea.value.length;
    inMeta.textContent = `${L('输入', 'Input')} (${inLen})`;
    outMeta.textContent = `${L('输出', 'Output')} (${outArea.value.length})`;
  };

  let lastBytes = null;
  let binaryFileActive = false;
  const runOp = async () => {
    if (hasFields) {
      if (op.fieldsMode === 'slots') {
        opCtrl.setInput('');
        for (const [k, ta] of fieldInputs) opCtrl.setField(k, ta.value);
      } else {
        const vals = op.fields.map((f) => fieldInputs.get(f.key)?.value ?? '');
        opCtrl.setInput(vals.join(op.fieldsJoin ?? '\n'));
      }
    } else if (!hasNoInput && !binaryFileActive) {
      opCtrl.setInput(inArea.value);
    }
    statusEl.textContent = L('计算中…', 'Running...');
    const res = await opCtrl.run();
    const cur = opCtrl.getState();
    mediaPreview.replaceChildren();
    if (res.ok) {
      outArea.value = cur.output || '';
      statusEl.textContent = L(`已完成 (${cur.elapsedMs}ms)`, `Done (${cur.elapsedMs}ms)`);
      if (typeof outArea.value === 'string' && /^data:image\/(png|jpeg|jpg|gif|webp|bmp|avif);base64,/i.test(outArea.value)) {
        mediaPreview.append(h('img', { src: outArea.value, alt: opTitle(op), style: 'max-width:100%;max-height:260px;' }));
      }
      if (Array.isArray(cur.files) && cur.files.length) {
        for (const af of cur.files) {
          if (!af?.bytes) continue;
          const dlBtn = h('button', {
            type: 'button',
            onclick: () => {
              const blob = new Blob([af.bytes], { type: af.mime || 'application/octet-stream' });
              const u = URL.createObjectURL(blob);
              const a = h('a', { href: u, download: af.name || `${op.id}.bin` });
              a.click();
              setTimeout(() => URL.revokeObjectURL(u), 1500);
            },
          }, `${L('下载产物', 'Download')}: ${af.name || 'output.bin'} (${af.bytes.length} B)`);
          mediaPreview.append(dlBtn);
        }
      }
    } else {
      outArea.value = '';
      statusEl.textContent = L(`错误：${res.error}`, `Error: ${res.error}`);
    }
    updateMeta();
  };

  inArea.addEventListener('input', () => {
    binaryFileActive = false;
    lastBytes = null;
    opCtrl.setInput(inArea.value);
    updateMeta();
  });
  inArea.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runOp(); }
  });

  // Action bar embedded strictly in middle seam: ONLY Run + Swap (1:1 with index.html, zero extra big buttons!)
  const runLabel = hasNoInput
    ? L('执行', 'Run')
    : (currentDir === 'encode' ? L('编码', 'Encode') : (currentDir === 'decode' ? L('解码', 'Decode') : L('执行', 'Run')));
  const runBtn = h('button', {
    type: 'button',
    'data-ui-role': 'Button',
    'data-ui-slot': 'run',
    onclick: runOp,
  }, runLabel);

  const swapBtn = !hasNoInput && !hasFields
    ? h('button', {
        type: 'button',
        title: L('输出接下一轮输入', 'Use output as next input'),
        'aria-label': L('输出接下一轮输入', 'Use output as next input'),
        onclick: () => {
          if (!outArea.value) return;
          binaryFileActive = false;
          lastBytes = null;
          inArea.value = outArea.value;
          opCtrl.setInput(inArea.value);
          updateMeta();
          runOp();
        },
      }, '⇅')
    : null;

  const fileInput = h('input', {
    type: 'file',
    hidden: true,
    onchange: async () => {
      const f = fileInput.files?.[0];
      fileInput.value = '';
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      lastBytes = bytes;
      // 严禁用 f.text() 损坏二进制文件：先做严格 UTF-8 探测；若含非文本字节或算子声明 acceptsBytes，走 rawBytes 无损通道。
      let isBinary = Boolean(op.acceptsBytes);
      let decodedText = '';
      if (!isBinary) {
        try {
          decodedText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          if (/[\x00-\x08\x0E-\x1F]/.test(decodedText)) isBinary = true;
        } catch {
          isBinary = true;
        }
      }
      if (isBinary && typeof opCtrl.setFile === 'function') {
        binaryFileActive = true;
        inArea.value = `[${L('二进制文件', 'Binary file')}: ${f.name} (${bytes.length} B)]`;
        opCtrl.setFile(bytes, f.name);
      } else {
        binaryFileActive = false;
        if (!decodedText) decodedText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
        inArea.value = decodedText;
        opCtrl.setInput(decodedText);
      }
      updateMeta();
    },
  });

  const inputPane = !hasNoInput
    ? h('div', { class: 'min-io-pane' },
        h('div', { class: 'min-io-head' },
          inMeta,
          h('div', { class: 'min-io-tools' },
            h('button', { type: 'button', onclick: () => fileInput.click() }, L('文件', 'File')),
            fileInput,
            h('button', { type: 'button', onclick: () => { binaryFileActive = false; lastBytes = null; inArea.value = ''; outArea.value = ''; opCtrl.setInput(''); updateMeta(); } }, L('清空', 'Clear')),
          ),
        ),
        hasFields ? fieldContainer : inArea,
      )
    : null;

  const seamHead = h('div', {
    class: 'min-io-seam',
    title: L('拖动调整输入框高度（双击重置）', 'Drag to resize input height (double-click to reset)'),
  },
    outMeta,
    h('div', { class: 'min-io-seam-actions' }, runBtn, swapBtn),
    h('div', { class: 'min-io-tools' },
      h('button', { type: 'button', onclick: () => navigator.clipboard?.writeText(outArea.value).catch(() => {}) }, L('复制', 'Copy')),
      h('button', {
        type: 'button',
        onclick: () => {
          const blob = new Blob([outArea.value], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = h('a', { href: url, download: `${op.id}-output.txt` });
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
      }, L('导出', 'Export')),
    ),
  );

  const bottomResizer = h('div', {
    class: 'min-io-resizer',
    role: 'separator',
    'aria-orientation': 'horizontal',
    title: L('拖动调整输出框高度（双击重置）', 'Drag to resize output height (double-click to reset)'),
  });

  if (!hasNoInput && !hasFields) attachVerticalResizer(seamHead, inArea, 220);
  attachVerticalResizer(bottomResizer, outArea, 220);

  // Education disclosure: single title + same-row "始终展开科普" checkbox (MT885 & MT886 parity)
  let keepEduOpen = false;
  try { keepEduOpen = localStorage.getItem(STORAGE_KEYS.eduKeepOpen) === '1'; } catch { /* ignore */ }
  const eduBody = h('div', { class: 'min-disclosure-body' });
  const keepCheck = h('input', {
    type: 'checkbox',
    checked: keepEduOpen,
    onclick: (e) => e.stopPropagation(),
    onchange: () => {
      try { localStorage.setItem(STORAGE_KEYS.eduKeepOpen, keepCheck.checked ? '1' : '0'); } catch { /* ignore */ }
      if (keepCheck.checked) eduDetails.open = true;
    },
  });
  const eduDetails = h('details', { class: 'min-disclosure', open: keepEduOpen },
    h('summary', { class: 'min-edu-summary' },
      h('strong', null, tKey('ui.edu.title', '科普与示例', 'Guide & Examples')),
      h('label', { class: 'min-edu-keep-open', onclick: (e) => e.stopPropagation() },
        keepCheck,
        h('span', null, tKey('ui.edu.keepOpen', '始终展开科普', 'Always expand guide')),
      ),
    ),
    eduBody,
  );

  const loadEdu = async () => {
    try {
      await engine.edu?.ready?.();
      const entry = engine.edu?.get?.(op.id);
      if (!entry) {
        eduBody.replaceChildren(h('p', null, descText || L('暂无科普条目。', 'No guide entry yet.')));
        return;
      }
      const items = [];
      if (entry.summary || entry.principle) items.push(h('p', null, entry.summary || entry.principle));
      if (Array.isArray(entry.examples) && entry.examples.length) {
        items.push(h('div', { class: 'min-row' }, ...entry.examples.slice(0, 4).map((ex, idx) => h('button', {
          type: 'button',
          onclick: () => {
            if (ex.input != null) { binaryFileActive = false; lastBytes = null; inArea.value = String(ex.input); opCtrl.setInput(inArea.value); updateMeta(); }
            runOp();
          },
        }, ex.title || L(`示例 ${idx + 1}`, `Example ${idx + 1}`)))));
      }
      eduBody.replaceChildren(...(items.length ? items : [h('p', null, descText || opTitle(op))]));
    } catch {
      eduBody.replaceChildren(h('p', null, descText || opTitle(op)));
    }
  };
  if (keepEduOpen) loadEdu();
  eduDetails.addEventListener('toggle', () => { if (eduDetails.open && !eduBody.childNodes.length) loadEdu(); });

  updateMeta();
  host.replaceChildren(
    h('section', { class: 'min-op-workbench', 'data-input-mode': hasNoInput ? 'none' : 'text' },
      h('div', { class: 'min-op-config' },
        h('div', { class: 'min-op-header' }, h('h1', null, opTitle(op)), favBtn),
        descText ? h('p', { class: 'min-op-desc' }, descText) : null,
        familyRow,
        dirRow,
        paramBox,
        ioCodingDetails,
        eduDetails,
      ),
      h('div', { class: 'min-op-data' },
        h('div', { class: 'min-io-unified' },
          inputPane,
          h('div', { class: 'min-io-pane' }, seamHead, outArea),
          bottomResizer,
        ),
        mediaPreview,
        h('div', { class: 'min-io-footer' }, statusEl, h('small', { class: 'min-mono' }, op.id)),
      ),
    ),
  );
}
