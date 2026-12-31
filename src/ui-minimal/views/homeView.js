/*
 * src/ui-minimal/views/homeView.js — Home One-Key Smart Decode studio (1:1 parity, zero initial control pile-up).
 */
import { engine, controllers, h, L, opTitle, navigate } from '../dom.js';

export function renderHomeView(host) {
  const home = controllers.routes.home;
  const st = home.getState();

  const inputEl = h('textarea', {
    class: 'min-home-input',
    id: 'minHomeInput',
    'data-ui-role': 'TextArea',
    'data-ui-slot': 'input',
    placeholder: L('粘贴任意密文、编码或字符串，一键智能识别解码…', 'Paste ciphertext or encoded string for one-key smart decode...'),
  }, st.input || '');

  const statusEl = h('span', { role: 'status', 'aria-live': 'polite' }, '');
  const resultsEl = h('div', { class: 'min-home-results', 'data-ui-slot': 'output' });

  const cribInput = h('input', {
    type: 'text',
    value: (Array.isArray(st.targets) ? st.targets.join(', ') : '') || '',
    placeholder: L('可选目标关键字（如 flag{）', 'Optional target crib (e.g. flag{)'),
    oninput: () => home.setTargets?.(cribInput.value ? [cribInput.value] : []),
  });
  const depthSel = h('select', {
    'aria-label': L('最大递归深度', 'Max recursion depth'),
  },
    ...[1, 2, 3].map((d) => h('option', { value: String(d), selected: d === 2 }, L(`深度 ${d}`, `Depth ${d}`))),
  );

  const renderCandidates = (cands) => {
    if (!cands || !cands.length) {
      resultsEl.replaceChildren(h('p', null, L('未发现高置信度解码候选。', 'No high-confidence candidates found.')));
      return;
    }
    resultsEl.replaceChildren(...cands.slice(0, 20).map((c) => {
      const chainIds = Array.isArray(c.steps) && c.steps.length
        ? c.steps.map((s) => s.opId)
        : (c.opId ? [c.opId] : []);
      const title = chainIds.map((id) => opTitle(engine.getOp(id)) || id).join(' → ') || L('候选结果', 'Candidate');
      const text = String(c.result ?? c.text ?? '');
      const score = c.confidence != null ? `${Math.round(Number(c.confidence) * 100)}%` : '';
      return h('article', { class: 'min-hit-card' },
        h('div', { class: 'min-hit-head' },
          h('strong', null, title, score ? ` (${score})` : ''),
          h('div', { class: 'min-row' },
            h('button', {
              type: 'button',
              onclick: () => navigator.clipboard?.writeText(text).catch(() => {}),
            }, L('复制', 'Copy')),
            chainIds[0] ? h('button', {
              type: 'button',
              onclick: () => navigate(`#/op/${encodeURIComponent(chainIds[0])}?dir=decode`),
            }, L('在算子页打开', 'Open Op')) : null,
          ),
        ),
        h('pre', { class: 'min-hit-out' }, text.slice(0, 2000)),
      );
    }));
  };

  const runDecode = async () => {
    const raw = inputEl.value;
    home.setInput(raw);
    if (!raw.trim()) {
      statusEl.textContent = L('请输入待解码内容', 'Enter input first');
      return;
    }
    statusEl.textContent = L('正在智能识别…', 'Decoding...');
    try {
      const res = await home.runDecode({
        maxDepth: Number(depthSel.value) || 2,
        timeBudget: 4000,
      });
      const count = res.candidates?.length || 0;
      statusEl.textContent = L(`完成：找到 ${count} 条候选`, `Done: ${count} candidates`);
      renderCandidates(res.candidates);
    } catch (err) {
      statusEl.textContent = L(`解码失败：${err?.message || err}`, `Failed: ${err?.message || err}`);
    }
  };

  inputEl.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runDecode(); }
  });

  const runBtn = h('button', {
    type: 'button',
    'data-ui-role': 'Button',
    'data-ui-slot': 'run',
    onclick: runDecode,
  }, L('一键智能解码', 'One-Key Smart Decode'));

  const clearBtn = h('button', {
    type: 'button',
    onclick: () => {
      inputEl.value = '';
      home.setInput('');
      resultsEl.replaceChildren();
      statusEl.textContent = '';
    },
  }, L('清空', 'Clear'));

  const fileInput = h('input', {
    type: 'file',
    hidden: true,
    onchange: async () => {
      const f = fileInput.files?.[0];
      fileInput.value = '';
      if (!f) return;
      const bytes = new Uint8Array(await f.arrayBuffer());
      // 严禁用 f.text() 破坏二进制文件字节：先严格 UTF-8 校验，非文本字节转 hex/原始文件通道。
      let isBinary = false;
      let decoded = '';
      try {
        decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        if (/[\x00-\x08\x0E-\x1F]/.test(decoded)) isBinary = true;
      } catch {
        isBinary = true;
      }
      if (isBinary) {
        const previewLen = Math.min(bytes.length, 4096);
        let hex = '';
        for (let i = 0; i < previewLen; i++) hex += bytes[i].toString(16).padStart(2, '0');
        inputEl.value = `[${L('二进制文件', 'Binary file')}: ${f.name} (${bytes.length} B)]`;
        home.setFile({ bytes, name: f.name, hexPreview: hex });
        statusEl.textContent = L(`已载入二进制文件 ${f.name}（${bytes.length} B）`, `Loaded binary file ${f.name} (${bytes.length} B)`);
      } else {
        inputEl.value = decoded;
        home.setInput(decoded);
      }
    },
  });

  const advDetails = h('details', { class: 'min-disclosure' },
    h('summary', null, L('解码设置（目标词 / 深度）', 'Decode Options (Crib / Depth)')),
    h('div', { class: 'min-disclosure-body' },
      h('div', { class: 'min-param-field' }, h('label', null, L('目标关键字 / Crib', 'Target Crib')), cribInput),
      h('div', { class: 'min-param-field' }, h('label', null, L('递归深度', 'Max Depth')), depthSel),
    ),
  );

  host.replaceChildren(
    h('section', { class: 'min-home' },
      h('header', { class: 'min-home-head' },
        h('h1', null, L('首页 · 一把梭', 'Home · Smart Decode')),
        h('small', null, L('纯前端零外发 · 自动识别常见 CTF 编码与多层嵌套', '100% offline · Auto-detect encodings & multi-layer chains')),
      ),
      inputEl,
      h('div', { class: 'min-home-actions' },
        runBtn,
        clearBtn,
        h('button', { type: 'button', onclick: () => fileInput.click() }, L('导入文件', 'Import File')),
        fileInput,
        statusEl,
      ),
      advDetails,
      resultsEl,
    ),
  );
}
