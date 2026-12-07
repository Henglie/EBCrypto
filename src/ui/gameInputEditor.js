// The board owns immediate pointer/keyboard edits. Shared feedback owns status
// motion; native details and standard buttons use the application's controllers.
import { gameInputDeclaration, gameBoard, validateGameBoard, gameRowText, parseGameText, gameInputInvocation, gameRowsInvocation, playGameCell } from '../core/gameInputContract.js';
import { animateFeedback } from './expressiveMotion.js';
import * as bullsHistoryContract from '../core/bullsCowsHistory.js';

const WORDS = {
  zh: { size: '棋盘尺寸', mode: '操作方式', edit: '编辑盘面', play: '试玩', clear: '清空棋盘', solved: '还原棋盘', example: '载入示例', text: '导入或查看文本', import: '导入棋盘', export: '更新文本', source: '棋盘文本', ready: '棋盘可以求解', imported: '已导入棋盘', cleared: '已清空棋盘', cell: (r, c) => `第 ${r} 行，第 ${c} 列`, on: '亮', off: '灭', blank: '空格', empty: '未填写', move: '只能移动空格相邻的数字', invalid: '请检查棋盘：', sudoku: '每行、每列、每宫数字不能重复。空格留空；12 阶可填 10/11/12 或 A/B/C。', lightsout: '编辑时点击单格开关灯；试玩时点击会翻转本格及上下左右四格。目标为全部熄灭。', taquin: '编辑时填写 0 到 N²−1，每个数字一次，0 表示唯一空格；试玩时点击相邻数字移动。', keyboard: '方向键移动焦点；Home/End 跳到行首/尾；Ctrl+Enter 求解。大棋盘可在框内横向滚动。', modeEdit: '已切换为编辑盘面', modePlay: '已切换为试玩', importError: '导入失败，原棋盘已保留：' },
  en: { size: 'Board size', mode: 'Interaction', edit: 'Edit board', play: 'Play', clear: 'Clear board', solved: 'Reset puzzle', example: 'Load example', text: 'Import or view text', import: 'Import board', export: 'Update text', source: 'Board text', ready: 'Board is ready to solve', imported: 'Board imported', cleared: 'Board cleared', cell: (r, c) => `Row ${r}, column ${c}`, on: 'On', off: 'Off', blank: 'Empty tile', empty: 'Not entered', move: 'Choose a tile next to the empty space', invalid: 'Check the board: ', sudoku: 'Each row, column and box uses each value once. Leave unknown cells empty; a 12×12 board accepts 10/11/12 or A/B/C.', lightsout: 'Edit toggles one light. Play toggles that light and its four orthogonal neighbours. The target is all lights off.', taquin: 'Enter every number 0 to N²−1 once. 0 is the only empty tile. In Play, click a neighbouring tile to move it.', keyboard: 'Arrow keys move focus; Home/End move within a row; Ctrl+Enter solves. Large boards scroll inside the frame.', modeEdit: 'Editing board', modePlay: 'Playing board', importError: 'Import failed; the previous board was kept: ' },
};
const node = (tag, attrs = {}, text) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) if (value !== undefined && value !== null) el.setAttribute(key, String(value));
  if (text !== undefined) el.textContent = text;
  return el;
};
let nextId = 0;

export function createGameInputEditor({ op, params = {}, getParams = () => params, onParamsChange = () => {}, onChange = () => {}, onRun = () => {}, locale = 'zh', value = '' }) {
  const spec = gameInputDeclaration(op);
  if (!spec) return null;
  const words = { ...WORDS[locale === 'zh' ? 'zh' : 'en'], takuzu: locale === 'zh' ? '每行每列的 0、1 各占一半，不可三连；完成的行和列互不相同。点击格子依次切换空白、0、1。' : 'Rows and columns contain equal numbers of 0 and 1, no three equal neighbours, and distinct completed lines. Click cycles blank, 0, 1.', latin: locale === 'zh' ? '每行、每列恰好使用 1..N 各一次，没有数独宫格约束。空格留空；求解 2..12 阶。' : 'Each row and column uses 1..N once. There are no Sudoku boxes. Leave unknown cells empty; solve sizes 2..12.' }, uid = `game-grid-${++nextId}`;
  let board = gameBoard(spec), play = false, selected = [0, 0], disposed = false, statusStop = null, legacyText = null;
  const savedSizes = new Map();
  const element = node('section', { class: 'game-input-editor', 'data-game': spec.game, 'aria-label': op.name || spec.game });
  const toolbar = node('div', { class: 'game-grid-toolbar' });
  const sizeLabel = node('label', { for: uid + '-size' }, words.size);
  const sizeSelect = node('select', { id: uid + '-size', 'data-game-size': '' });
  for (const size of spec.sizes) sizeSelect.append(node('option', { value: size }, `${size} × ${size}`));
  sizeSelect.value = String(board.size); sizeLabel.append(sizeSelect); toolbar.append(sizeLabel);
  const modeSelect = node('select', { id: uid + '-mode', 'data-game-mode': '' });
  if (spec.game === 'latin') {
    const labels = locale === 'zh' ? ['兼容旧输入', '补全棋盘', '生成循环方阵'] : ['Legacy input', 'Complete board', 'Generate cyclic square'];
    ['auto','solve','generate'].forEach((value,i) => modeSelect.append(node('option', { value }, labels[i])));
    modeSelect.value = getParams()[spec.modeParameter] ?? 'auto';
    const label = node('label', { for: uid + '-mode' }, words.mode); label.append(modeSelect); toolbar.append(label);
  } else if (!['sudoku','takuzu'].includes(spec.game)) {
    modeSelect.append(node('option', { value: 'edit' }, words.edit), node('option', { value: 'play' }, words.play));
    const label = node('label', { for: uid + '-mode' }, words.mode); label.append(modeSelect); toolbar.append(label);
  }
  const button = (label, attr, action) => { const b = node('button', { type: 'button', class: 'chip-btn', [attr]: '' }, label); b.addEventListener('click', action); toolbar.append(b); return b; };
  button(words.example, 'data-game-example', () => { legacyText = null; if (spec.game === 'latin') onParamsChange({ [spec.modeParameter]: 'solve' }); board = exampleBoard(spec, board.size); play = false; modeSelect.value = 'edit'; render(); commit(); });
  if (spec.game === 'taquin') button(words.solved, 'data-game-reset', () => { board = gameBoard(spec, board.size); render(); commit(); });
  button(words.clear, 'data-game-clear', () => clear());
  const coverage = spec.game === 'sudoku' ? locale === 'zh' ? ' 求解器返回一个解，不证明唯一性。' : ' The solver returns one solution; it does not prove uniqueness.' : spec.game === 'lightsout' ? locale === 'zh' ? ' 返回一个可行点击方案，不保证最少点击。' : ' It returns a valid click pattern, not necessarily a minimum.' : '';
  const instructions = node('p', { class: 'game-grid-hint', id: uid + '-hint' }, words[spec.game] + coverage);
  const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0', 'aria-label': words.size });
  const grid = node('div', { class: 'game-grid', role: 'grid', 'aria-describedby': uid + '-hint', 'aria-label': op.name || spec.game }); scroll.append(grid);
  const keyHint = node('p', { class: 'game-grid-hint' }, words.keyboard);
  const status = node('p', { class: 'game-grid-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', id: uid + '-status' });
  const details = node('details', { class: 'game-grid-source' }); details.append(node('summary', {}, words.text));
  const source = node('textarea', { class: 'game-grid-text', rows: 6, spellcheck: 'false', 'aria-label': words.source, 'data-game-text': '' });
  const textActions = node('div', { class: 'game-grid-toolbar' });
  const importButton = node('button', { class: 'chip-btn', type: 'button', 'data-game-import': '' }, words.import);
  const exportButton = node('button', { class: 'chip-btn', type: 'button', 'data-game-export': '' }, words.export);
  textActions.append(importButton, exportButton); details.append(source, textActions);
  element.append(toolbar, instructions, scroll, keyHint, status, details);

  function notify(message, error = false) {
    statusStop?.(); status.textContent = message; status.classList.toggle('error', error);
    status.dataset.valid = String(!error); statusStop = animateFeedback(status);
  }
  function explain(error) {
    if (locale !== 'zh') return error.message;
    const labels = { GAME_CELL: '格值超出范围，或有格子尚未填写。', GAME_CONFLICT: spec.game === 'takuzu' ? '0/1 数量超额、出现三连，或已有两条相同的完整行/列。' : spec.game === 'latin' ? '拉丁方的同行或同列存在重复数字。' : '数独的同行、同列或同宫存在重复数字。', GAME_PERMUTATION: '每个数字必须恰好出现一次，且只有一个空格（0）。', GAME_PARAMETER: '棋盘尺寸与参数不一致。', GAME_SHAPE: '行数或每行格数与棋盘尺寸不一致。', GAME_SIZE: '不支持此棋盘尺寸。', GAME_EMPTY: '请先粘贴完整棋盘。', GAME_TOKEN: '文本中包含非法格值或符号。', GAME_LIMIT: '棋盘文本超过 16 KiB。' };
    return labels[error.code] || error.message;
  }
  function generationMode() { const mode = getParams()[spec.modeParameter] ?? 'auto'; return spec.game === 'latin' && (mode === 'generate' || mode === 'auto' && legacyText !== null); }
  function showOperationMode() {
    if (spec.game !== 'latin') return;
    const mode = getParams()[spec.modeParameter] ?? 'auto'; modeSelect.value = mode;
    const generating = generationMode(); scroll.hidden = generating; keyHint.hidden = generating; sizeLabel.hidden = generating;
    instructions.textContent = generating ? locale === 'zh' ? '生成循环拉丁方：使用阶数参数 2..26；大于 12 阶只生成，不提供棋盘求解。' : 'Generate a cyclic square using order 2..26. Orders above 12 are generation-only.' : words.latin;
  }
  function verify() { if (generationMode()) return null; try { validateGameBoard(spec, board); return null; } catch (error) { return error; } }
  function updateCellState() {
    for (const el of grid.querySelectorAll('[data-cell]')) {
      const [r, c] = el.dataset.cell.split(',').map(Number), v = board.cells[r][c];
      const value = v === null || ['sudoku','latin'].includes(spec.game) && v === 0 ? '' : String(v);
      if (el.tagName === 'INPUT') { if (el.value !== value) el.value = value; }
      else el.textContent = spec.game === 'lightsout' ? v === 1 ? '1' : '0' : spec.game === 'takuzu' ? v === null ? '·' : String(v) : v === 0 ? '' : value;
      el.classList.toggle('on', spec.game === 'lightsout' && v === 1);
      el.classList.toggle('empty-tile', spec.game === 'taquin' && v === 0);
      if (spec.game === 'lightsout') el.setAttribute('aria-pressed', String(v === 1));
      el.setAttribute('aria-label', `${words.cell(r + 1, c + 1)}: ${spec.game === 'lightsout' ? v ? words.on : words.off : v === 0 && spec.game === 'taquin' ? words.blank : value || words.empty}`);
      const max = spec.game === 'takuzu' ? 1 : spec.game === 'taquin' ? board.size * board.size - 1 : board.size;
      el.setAttribute('aria-invalid', String(!(spec.game === 'takuzu' && v === null) && (!Number.isInteger(v) || v < 0 || v > max)));
    }
  }
  function render() {
    const n = board.size; sizeSelect.value = String(n); grid.replaceChildren();
    grid.style.setProperty('--game-size', String(n)); grid.setAttribute('aria-rowcount', n); grid.setAttribute('aria-colcount', n);
    for (let r = 0; r < n; r++) {
      const row = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < n; c++) {
        const wrap = node('div', { class: 'game-grid-cell', role: 'gridcell', 'aria-rowindex': r + 1, 'aria-colindex': c + 1 });
        const isButton = ['lightsout','takuzu'].includes(spec.game) || spec.game === 'taquin' && play;
        const field = node(isButton ? 'button' : 'input', { class: 'game-grid-value', 'data-cell': `${r},${c}`, type: isButton ? 'button' : 'text', 'aria-describedby': uid + '-status' });
        if (!isButton) { field.inputMode = 'numeric'; field.autocomplete = 'off'; field.spellcheck = false; field.maxLength = 2; }
        if (spec.game === 'sudoku') { const [bh, bw] = spec.boxes[n]; if (c && c % bw === 0) wrap.classList.add('box-start'); if (r && r % bh === 0) wrap.classList.add('box-top'); }
        field.addEventListener('focus', () => { selected = [r, c]; });
        field.addEventListener('keydown', e => navigate(e, r, c));
        if (isButton) field.addEventListener('click', () => {
          if (disposed) return;
          if (spec.game === 'takuzu') board.cells[r][c] = board.cells[r][c] === null ? 0 : board.cells[r][c] === 0 ? 1 : null;
          else if (spec.game === 'lightsout' && !play) board.cells[r][c] ^= 1;
          else try { const result = playGameCell(spec, board, r, c); if (!result.moved) { notify(words.move); return; } board = result.board; } catch (error) { notify(words.invalid + explain(error), true); return; }
          updateCellState(); commit();
        });
        else field.addEventListener('input', () => {
          legacyText = null;
          const raw = field.value.trim(), numeric = /^[A-C]$/i.test(raw) && spec.game === 'sudoku' ? raw.toUpperCase().charCodeAt(0) - 55 : /^\d+$/.test(raw) ? Number(raw) : raw === '' ? spec.game === 'taquin' ? null : 0 : raw;
          board.cells[r][c] = numeric; updateCellState(); commit();
        });
        field.addEventListener('paste', event => {
          const text = event.clipboardData?.getData('text/plain');
          if (text && (/[\n,\/]/.test(text) || text.trim().length > 2)) { event.preventDefault(); source.value = text; importText(text); }
        });
        wrap.append(field); row.append(wrap);
      }
      grid.append(row);
    }
    updateCellState(); showOperationMode(); const error = verify(); notify(error ? words.invalid + explain(error) : words.ready, !!error);
  }
  function navigate(event, r, c) {
    if (spec.game === 'takuzu' && ['0','1','Backspace','Delete'].includes(event.key)) { event.preventDefault(); board.cells[r][c] = ['0','1'].includes(event.key) ? Number(event.key) : null; updateCellState(); commit(); return; }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); onRun(); return; }
    const n = board.size; let nr = r, nc = c;
    if (event.key === 'ArrowUp') nr = Math.max(0, r - 1);
    else if (event.key === 'ArrowDown') nr = Math.min(n - 1, r + 1);
    else if (event.key === 'ArrowLeft') nc = Math.max(0, c - 1);
    else if (event.key === 'ArrowRight') nc = Math.min(n - 1, c + 1);
    else if (event.key === 'Home') { nc = 0; if (event.ctrlKey) nr = 0; }
    else if (event.key === 'End') { nc = n - 1; if (event.ctrlKey) nr = n - 1; }
    else return;
    event.preventDefault(); grid.querySelector(`[data-cell="${nr},${nc}"]`)?.focus();
  }
  function commit() {
    if (disposed) return;
    const error = verify(); notify(error ? words.invalid + explain(error) : words.ready, !!error);
    onChange(structuredClone(board), { valid: !error, error, legacyText });
  }
  function setSize(size, { writeParameter = true } = {}) {
    const n = Number(size); if (!spec.sizes.includes(n)) throw new Error('Unsupported board size');
    if (board.size === n) return;
    savedSizes.set(board.size, structuredClone(board)); board = savedSizes.get(n) ? structuredClone(savedSizes.get(n)) : gameBoard(spec, n);
    selected = [0, 0]; render();
    if (writeParameter && spec.sizeParameter) onParamsChange({ [spec.sizeParameter]: String(n) });
    commit();
  }
  function syncParams() {
    showOperationMode();
    if (!spec.sizeParameter) return;
    const raw = getParams()[spec.sizeParameter]; if (raw === undefined || raw === null || String(raw).trim() === '' || Number(raw) === 0) return;
    const size = Number(raw); if (!spec.sizes.includes(size)) { notify(words.invalid + 'Unsupported board size', true); return; }
    setSize(size, { writeParameter: false });
  }
  function importText(text, { silent = false } = {}) {
    if (disposed) return false;
    try {
      if (spec.game === 'latin' && (getParams()[spec.modeParameter] ?? 'auto') === 'auto' && /^\d+$/.test(text.trim())) { legacyText = text.trim(); source.value = legacyText; render(); if (!silent) commit(); notify(words.imported); return true; }
      const next = parseGameText(spec, text); legacyText = null; savedSizes.set(board.size, structuredClone(board)); board = next;
      if (spec.sizeParameter) onParamsChange({ [spec.sizeParameter]: String(next.size) });
      play = false; modeSelect.value = 'edit'; render(); if (!silent) commit(); notify(words.imported); return true;
    } catch (error) { source.value = text; notify(words.importError + explain(error), true); return false; }
  }
  function clear({ silent = false } = {}) { legacyText = null; board = gameBoard(spec, board.size, { cleared: true }); play = false; modeSelect.value = 'edit'; render(); source.value = ''; if (!silent) commit(); notify(words.cleared); }
  function prepare() { try { syncParams(); const result = spec.game === 'latin' && (getParams()[spec.modeParameter] ?? 'auto') === 'auto' && legacyText !== null ? gameRowsInvocation(op, [legacyText], getParams()) : gameInputInvocation(op, board, getParams()); onChange(structuredClone(board), { valid: true, prepared: true, legacyText }); return result; } catch (error) { throw Object.assign(new Error(explain(error)), { code: error.code }); } }
  sizeSelect.addEventListener('change', () => { try { setSize(Number(sizeSelect.value)); } catch (error) { notify(words.invalid + error.message, true); } });
  modeSelect.addEventListener('change', () => { if (spec.game === 'latin') { const mode = modeSelect.value; if (mode === 'solve') legacyText = null; onParamsChange({ [spec.modeParameter]: mode }); render(); commit(); return; } if (modeSelect.value === 'play' && verify()) { modeSelect.value = 'edit'; notify(words.invalid + explain(verify()), true); return; } play = modeSelect.value === 'play'; render(); notify(play ? words.modePlay : words.modeEdit); });
  importButton.addEventListener('click', () => importText(source.value));
  exportButton.addEventListener('click', () => { try { source.value = gameRowText(spec, board).join('\n'); notify(words.ready); } catch (error) { notify(words.invalid + explain(error), true); } });
  render(); syncParams(); if (value.trim()) importText(value, { silent: true });
  return { element, spec, getBoard: () => structuredClone(board), getText: () => gameRowText(spec, board).join('\n'), setSize, syncParams, importText, clear, prepare,
    dispose() { disposed = true; statusStop?.(); savedSizes.clear(); element.remove(); } };
}

function exampleBoard(spec, size) {
  const board = gameBoard(spec, size);
  if (spec.game === 'takuzu') {
    const cycles = {2:'01',4:'0011',6:'001011',8:'00110101',10:'0010110101'};
    const examples = Object.fromEntries(Object.entries(cycles).map(([n,row]) => [n,Array.from({length:Number(n)},(_,i)=>row.slice(i)+row.slice(0,i))]));
    if (examples[size]) { board.cells = examples[size].map(row => [...row].map(Number)); board.cells[0][0] = null; }
    return board;
  }
  if (spec.game === 'lightsout') return playGameCell(spec, board, Math.floor(size / 2), Math.floor(size / 2)).board;
  if (spec.game === 'taquin') return playGameCell(spec, board, size - 1, size - 2).board;
  if (spec.game === 'latin') { board.cells = Array.from({ length: size }, (_,r) => Array.from({ length: size }, (_,c) => r === c ? 0 : (r + c) % size + 1)); return board; }
  const [bh, bw] = spec.boxes[size];
  board.cells = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (Math.floor(r / bh) + r % bh * bw + c) % size + 1));
  for (let r = 0; r < size; r++) board.cells[r][r] = 0;
  return board;
}

function createFeedbackHistoryEditor({ contract, getText, setText, onRun, locale }) {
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
}

export function attachFeedbackHistoryEditor({ container, input, op, onRun, onEdit = () => {}, locale = 'zh' }) {
  if (op.inputEditor?.kind !== 'feedback-history' || op.inputEditor?.game !== 'bulls-cows') return null;
  if (!document.querySelector('link[data-game-grid-styles]')) { const link = node('link', { rel: 'stylesheet', href: new URL('./gameInputEditor.css', import.meta.url).href, 'data-game-grid-styles': '' }); document.head.append(link); }
  const editor = createFeedbackHistoryEditor({ contract: bullsHistoryContract, getText: () => input.value, setText: value => { input.value = value; onEdit(); input.dispatchEvent(new Event('input', { bubbles: true })); }, onRun, locale });
  const details = node('details', { class: 'game-grid-source' }); details.append(node('summary', {}, locale === 'zh' ? '导入或查看文本' : 'Import or view text'), input);
  container.append(editor.element, details); input.__feedbackHistory = editor;
  input.addEventListener('input', editor.sync);
  const observer = new MutationObserver(() => editor.sync()); observer.observe(input, { childList: true, characterData: true, subtree: true });
  const dispose = editor.dispose; editor.dispose = () => { observer.disconnect(); input.removeEventListener('input', editor.sync); if (input.__feedbackHistory === editor) delete input.__feedbackHistory; dispose(); };
  return editor;
}

export function mountGameInputEditor({ container, op, fieldAreas, getParams, onParamsChange, onRun, locale }) {
  if (op.inputEditor?.kind !== 'game-grid') return null;
  const spec = gameInputDeclaration(op); if (!spec) return null;
  if (!document.querySelector('link[data-game-grid-styles]')) { const link = node('link', { rel: 'stylesheet', href: new URL('./gameInputEditor.css', import.meta.url).href, 'data-game-grid-styles': '' }); document.head.append(link); }
  const controls = fieldAreas.map(wrap => wrap.querySelector('.io-field-area'));
  const legacy = container.querySelector('.io-fields');
  let disposed = false, carrierError = false, lastCarrier = controls.map(c => c.value).join('\n');
  const editor = createGameInputEditor({ op, getParams, onParamsChange, onRun, locale,
    onChange(board, { valid, legacyText }) {
      if (disposed) return;
      carrierError = false;
      const rows = spec.game === 'latin' && getParams()[spec.modeParameter] === 'generate' ? [] : legacyText !== null && legacyText !== undefined ? [legacyText] : valid ? gameRowText(spec, board) : board.cells.map(row => row.map(v => v === null ? '.' : typeof v === 'number' && spec.game === 'sudoku' ? v > 9 ? String.fromCharCode(55 + v) : v || '.' : String(v)).join(['taquin','latin'].includes(spec.game) ? ' ' : ''));
      controls.forEach((control, i) => { control.value = rows[i] ?? ''; }); lastCarrier = controls.map(c => c.value).join('\n');
      controls[0]?.dispatchEvent(new Event('input', { bubbles: true }));
    } });
  if (lastCarrier.trim()) carrierError = !editor.importText(lastCarrier, { silent: true });
  if (legacy) { legacy.hidden = true; legacy.classList.add('game-grid-legacy'); legacy.setAttribute('aria-hidden', 'true'); }
  container.append(editor.element); container.__gameInputEditor = editor;
  const prepare = editor.prepare;
  editor.prepare = () => { syncCarrier(); if (carrierError) throw new Error(locale === 'zh' ? '恢复的棋盘文本无效，请重新导入或编辑棋盘。' : 'Restored board text is invalid. Import or edit the board before solving.'); return prepare(); };
  function syncCarrier() {
    if (disposed) return;
    const text = controls.map(c => c.value).join('\n');
    if (text === lastCarrier) return; lastCarrier = text;
    if (text.trim()) carrierError = !editor.importText(text, { silent: true }); else { carrierError = false; editor.clear({ silent: true }); }
  }
  const observer = new MutationObserver(syncCarrier);
  controls.forEach(c => observer.observe(c, { childList: true, characterData: true, subtree: true }));
  const dispose = editor.dispose;
  editor.dispose = () => { disposed = true; observer.disconnect(); delete container.__gameInputEditor; if (legacy) { legacy.hidden = false; legacy.classList.remove('game-grid-legacy'); legacy.removeAttribute('aria-hidden'); } dispose(); };
  return editor;
}
