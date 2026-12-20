import { special } from '../../engine/views.js';

/** Native, font-independent matching UI. Both workbench shells supply their own
 * field styling and number-control factory; all scoring stays in the kernel. */
export function createMosaicPanel({ getImage, L = (zh, en) => en, numberInput, rich = false }) {
  const node = (tag, text, parent) => { const n = document.createElement(tag); if (text) n.textContent = text; parent?.append(n); return n; };
  const root = node('section'); root.className = rich ? 'lpng-mosaic' : 'min-card'; root.dataset.mosaic = '';
  node('p', L('框选完整一行，Shift 拖动追加行。按原始像素匹配字形，结果是候选；严重丢失的信息无法可靠还原。',
    'Select a complete line; Shift-drag to add lines. Match glyphs at original resolution. Results are candidates; lost detail cannot be reliably recovered.'), root);
  const tools = node('div', '', root); tools.className = rich ? 'lpng-row' : 'min-row';
  const button = (label, action) => { const b = node('button', label, tools); b.type = 'button'; if (rich) b.className = 'btn lpng-btn sm'; b.addEventListener('click', action); return b; };
  const status = node('p', '', root); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const canvas = node('canvas', '', root); canvas.dataset.mosaicCanvas = ''; canvas.style.cssText = 'display:block;max-width:100%;height:auto;touch-action:none;cursor:crosshair;image-rendering:pixelated';
  canvas.setAttribute('aria-label', L('马赛克文字选区；也可用下面的坐标字段', 'Pixelated text selection; coordinate fields are available below'));
  const rowsHost = node('div', '', root);
  const settings = node('div', '', root); settings.className = rich ? 'lpng-row' : 'min-row';
  const field = (title, input, parent = settings) => { const label = node('label', title + ' ', parent); label.append(input); if (!input.hasAttribute('aria-label') && input.matches('input,select,textarea')) input.setAttribute('aria-label', title); if (rich) label.className = 'lpng-field'; return input; };
  const num = (title, value, min, max, parent = settings) => {
    const n = numberInput ? numberInput({ value, min, max, step: 1, ariaLabel: title }) : node('input');
    if (!numberInput) { n.type = 'number'; n.value = value; n.min = min; n.max = max; n.step = 1; n.setAttribute('aria-label', title); }
    if (!numberInput) n.style.maxWidth = '7rem'; field(title, n, parent); return n.querySelector('input') || n;
  };
  const select = (title, choices) => {
    const n = node('select'); if (rich) n.className = 'lpng-select';
    for (const [value, label] of choices) { const opt = node('option', label, n); opt.value = value; }
    return field(title, n);
  };
  const block = num(L('方块大小', 'Block size'), 4, 1, 64);
  const ox = num(L('网格 X', 'Grid X'), 0, 0, 63), oy = num(L('网格 Y', 'Grid Y'), 0, 0, 63);
  const mode = select(L('采样', 'Sampling'), [['average', L('区域平均', 'Average')], ['center', L('中心', 'Center')], ['corner', L('左上角', 'Corner')]]);
  const alphabet = select(L('字符集', 'Alphabet'), [['latin', L('英数', 'Latin + digits')], ['num', L('数字', 'Digits')], ['english', L('英文', 'English')], ['zh', L('中文', 'Chinese')], ['zh_en', L('中英', 'Chinese + English')], ['mixed', L('汉数', 'Chinese + digits')], ['all', L('混排', 'Mixed')], ['filename', L('文件名', 'Filename')], ['custom', L('自定义', 'Custom')]]);
  const custom = field(L('候选字符', 'Candidate characters'), node('input')); custom.placeholder = L('自定义字符集', 'Custom alphabet');
  const fonts = field(L('字体（分号分隔）', 'Fonts (semicolon separated)'), node('input')); fonts.value = 'Arial;Microsoft YaHei;SimSun';
  const fontFile = field(L('导入字体', 'Import font'), node('input')); fontFile.type = 'file'; fontFile.accept = '.ttf,.otf,.woff,.woff2';
  const fg = field(L('字色', 'Text colour'), node('input')); fg.type = 'color'; fg.value = '#000000';
  const bg = field(L('底色', 'Background'), node('input')); bg.type = 'color'; bg.value = '#ffffff';
  if (rich) {
    for (const input of [custom, fonts, fontFile]) input.classList.add('control-input');
    for (const input of [fg, bg]) input.classList.add('control-color');
  }
  const results = node('div', '', root); results.dataset.mosaicResults = '';
  let image = null, imageData = null, rows = [], start = null, sequence = 0, fontTicket = 0, report = null, loadedFont = null;
  const stop = () => { sequence++; solveBtn.disabled = false; autoBtn.disabled = false; };
  const draw = () => {
    if (!image) return;
    const ctx = canvas.getContext('2d'); ctx.putImageData(imageData, 0, 0);
    const scale = image.width / Math.max(1, canvas.clientWidth);
    ctx.strokeStyle = '#087bf5'; ctx.lineWidth = Math.max(1, 2 * scale);
    rows.forEach(r => {
      if (![r.x, r.y, r.width, r.height, r.count].every(Number.isFinite) || r.count < 1 || r.count > 64) return;
      ctx.strokeRect(r.x, r.y, r.width, r.height);
      for (let k = 1; k < r.count; k++) { const x = r.x + r.width * k / r.count; ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x, r.y + r.height); ctx.stroke(); }
    });
  };
  const invalidate = () => { stop(); report = null; results.replaceChildren(); };
  function rowControls() {
    rowsHost.replaceChildren();
    rows.forEach((r, i) => {
      const wrap = node('fieldset', '', rowsHost); node('legend', L(`第 ${i + 1} 行`, `Line ${i + 1}`), wrap);
      const row = node('div', '', wrap); row.className = rich ? 'lpng-row' : 'min-row';
      for (const [key, title, min, max] of [['x', 'X', 0, image.width - 1], ['y', 'Y', 0, image.height - 1], ['width', L('宽', 'Width'), 1, image.width], ['height', L('高', 'Height'), 1, image.height], ['count', L('字数', 'Characters'), 1, 64], ['size', L('字号', 'Font size'), 5, 220]]) {
        const n = num(title, r[key], min, max, row);
        n.addEventListener('input', () => { r[key] = Number(n.value); invalidate(); draw(); });
      }
      const del = node('button', L('移除此行', 'Remove line'), row); del.type = 'button'; if (rich) del.className = 'btn lpng-btn sm danger'; del.onclick = () => { rows.splice(i, 1); invalidate(); rowControls(); draw(); };
    });
  }
  const clear = () => { invalidate(); rows = []; rowControls(); draw(); };
  function useImage() {
    const source = getImage();
    if (!source) { status.textContent = L('请先打开图片。', 'Open an image first.'); return; }
    if (source.width < 4 || source.height < 4 || source.width > 10000 || source.height > 10000 || source.width * source.height > 18000000) { status.textContent = L('每边须为 4–10000 像素，总计不超过 1800 万像素。', 'Use 4–10000 pixels per side, up to 18 million pixels.'); return; }
    image = { width: source.width, height: source.height, data: new Uint8ClampedArray(source.data) };
    imageData = new ImageData(image.data, image.width, image.height);
    canvas.width = image.width; canvas.height = image.height; clear();
    status.textContent = L('已载入当前编辑像素，请框选一行。', 'Current edited pixels loaded. Select a line.');
  }
  button(L('载入当前图像', 'Load current image'), useImage);
  button(L('添加坐标选区', 'Add coordinate selection'), () => {
    if (!image) useImage(); if (!image || rows.length >= 16) return;
    rows.push({ x: 0, y: 0, width: image.width, height: Math.min(32, image.height), count: Math.max(1, Math.min(64, Math.round(image.width / 24))), size: 24 }); invalidate(); rowControls(); draw();
  });
  button(L('清除选区', 'Clear selection'), clear);
  button(L('估计马赛克网格', 'Estimate block grid'), async () => {
    if (!image || !rows.length) { status.textContent = L('请先框选文字。', 'Select a text row first.'); return; }
    const api = await special.loadMosaicMatching(), grid = api.suggestMosaicGrid(image, rows[0]);
    invalidate(); block.value = grid.block; ox.value = grid.ox; oy.value = grid.oy;
    for (const input of [block, ox, oy]) input.dispatchEvent(new Event('input', { bubbles: true }));
    status.textContent = L(`建议方块 ${grid.block}px，偏移 (${grid.ox}, ${grid.oy})；请核对后匹配。`, `Suggested ${grid.block}px blocks at (${grid.ox}, ${grid.oy}); review before matching.`);
  });
  const solveBtn = button(L('按参数匹配', 'Match parameters'), () => solve(false)); solveBtn.dataset.mosaicSolve = '';
  const autoBtn = button(L('尝试字号匹配', 'Search font sizes'), () => solve(true)); autoBtn.dataset.mosaicAuto = '';
  button(L('停止', 'Stop'), () => { stop(); status.textContent = L('已停止。', 'Stopped.'); });
  button(L('复制全部', 'Copy all'), async () => { if (report) { try { await navigator.clipboard.writeText(report.lines.map(v => v.text).join('\n')); } catch (e) { status.textContent = e.message; } } });
  button(L('导出记录', 'Export record'), () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...report, rows }, null, 2)], { type: 'application/json' }));
    const a = node('a'); a.href = url; a.download = 'mosaic-candidates.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: Math.max(0, Math.min(image.width, (e.clientX - r.left) * image.width / r.width)), y: Math.max(0, Math.min(image.height, (e.clientY - r.top) * image.height / r.height)) }; };
  canvas.addEventListener('pointerdown', e => {
    if (!image || e.button !== 0) return; invalidate();
    if (!e.shiftKey) rows = []; if (rows.length >= 16) return;
    start = { ...point(e), index: rows.length }; rows.push({ x: start.x, y: start.y, width: 1, height: 1, count: 1, size: 24 }); canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!start) return; const p = point(e), r = rows[start.index];
    r.x = Math.floor(Math.min(start.x, p.x)); r.y = Math.floor(Math.min(start.y, p.y));
    r.width = Math.max(1, Math.floor(Math.abs(p.x - start.x))); r.height = Math.max(1, Math.floor(Math.abs(p.y - start.y)));
    r.size = Math.max(5, Math.min(220, r.height)); r.count = Math.max(1, Math.min(64, Math.round(r.width / r.size))); draw();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, () => { if (!start) return; start = null; rowControls(); draw(); });
  fontFile.addEventListener('change', async () => {
    const f = fontFile.files[0]; if (!f) return;
    const ticket = ++fontTicket;
    try {
      if (f.size > 32 * 1024 * 1024) throw new Error(L('字体上限 32 MiB。', 'Font limit: 32 MiB.'));
      const face = new FontFace('MosaicLocalFont', await f.arrayBuffer()); await face.load();
      if (!root.isConnected || ticket !== fontTicket) return; if (loadedFont) document.fonts.delete(loadedFont); loadedFont = face; document.fonts.add(face); fonts.value = 'MosaicLocalFont'; invalidate();
    } catch (e) { if (ticket === fontTicket) status.textContent = e.message; }
  });
  for (const input of [block, ox, oy, mode, alphabet, custom, fonts, fg, bg]) input.addEventListener('input', invalidate);
  async function solve(autoSize = false) {
    const ticket = ++sequence; report = null; results.replaceChildren(); solveBtn.disabled = autoBtn.disabled = true;
    try {
      if (!image) throw new Error(L('请先载入当前图像并框选文字。', 'Load an image and select text first.'));
      const api = await special.loadMosaicMatching();
      const chars = api.mosaicAlphabet(alphabet.value, custom.value);
      const families = [...new Set(fonts.value.split(';').map(v => v.trim()).filter(Boolean))];
      if (!families.length || families.length > 8) throw new Error(L('请输入 1–8 种字体。', 'Enter 1–8 font families.'));
      const grid = autoSize ? api.suggestMosaicGrid(image, rows[0] || {}) : null;
      if (grid && grid.confidence > .25) { block.value = grid.block; ox.value = grid.ox; oy.value = grid.oy; }
      const match = api.prepareMosaicMatch(image, { rows, block: Number(block.value), ox: Number(ox.value), oy: Number(oy.value), mode: mode.value, foreground: fg.value, background: bg.value, allowSpace: chars.includes(' ') });
      match.sizeSearch = autoSize;
      const sampleCount = match.slots.reduce((sum, slot) => sum + slot.points.length, 0);
      if (chars.length * families.length * match.slots.length > 250000 || chars.length * families.length * sampleCount * (autoSize ? 5 : 1) > 25000000) throw new Error(L('计算量超限：请减少选区、字符集或字体数量。', 'Budget exceeded: reduce rows, alphabet or fonts.'));
      const scratch = node('canvas'); scratch.width = scratch.height = 132; const ctx = scratch.getContext('2d', { willReadFrequently: true });
      const begin = performance.now(); let batch = begin;
      for (const family of families) {
        await document.fonts.load(`96px "${family.replace(/["\\]/g, '')}"`);
        for (const ch of chars) {
          if (ticket !== sequence || !root.isConnected || root.hidden || root.closest('[hidden]')) return;
          if (performance.now() - begin > 20000) throw new Error(L('已达 20 秒预算，请缩小字符集后重试。', '20-second budget reached. Narrow the alphabet and retry.'));
          ctx.clearRect(0, 0, 132, 132); ctx.font = `96px "${family.replace(/["\\]/g, '')}"`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#000'; ctx.fillText(ch, 66, 100.56);
          const rgba = ctx.getImageData(0, 0, 132, 132).data, alpha = new Uint8Array(132 * 132);
          for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
          api.scoreMosaicGlyph(match, api.mosaicRaster(alpha), ch, family);
          if (performance.now() - batch > 12) {
            status.textContent = L(`已比较 ${match.tested} 个字形…`, `${match.tested} glyphs compared…`);
            await new Promise(r => setTimeout(r, 0)); batch = performance.now();
          }
        }
      }
      if (ticket !== sequence) return;
      report = api.mosaicMatchReport(match);
      status.textContent = L(`完成，${match.tested} 个字形。请逐字复核候选。`, `Complete: ${match.tested} glyphs. Review candidates character by character.`);
      report.lines.forEach((line, i) => {
        node('h3', L(`第 ${i + 1} 行：${line.text}`, `Line ${i + 1}: ${line.text}`), results);
        line.cells.forEach(cell => {
          const item = node('details', '', results); node('summary', `${cell.index + 1}. ${cell.blank ? '?' : cell.candidates[0]?.ch || '?'}${cell.weak ? L(' · 复核', ' · Review') : ''}`, item);
          node('p', cell.candidates.map(c => `${c.ch}  ${(c.error * 100).toFixed(2)}%  ${c.font} ${c.size.toFixed(1)}px`).join(' / '), item);
        });
      });
    } catch (e) { if (ticket === sequence) status.textContent = e.message; }
    finally { if (ticket === sequence) solveBtn.disabled = autoBtn.disabled = false; }
  }
  const cancel = () => { if (solveBtn.disabled) status.textContent = L('已停止。', 'Stopped.'); stop(); };
  return { element: root, load: useImage, cancel, dispose() { stop(); fontTicket++; if (loadedFont) document.fonts.delete(loadedFont); image = imageData = null; rows = []; } };
}
