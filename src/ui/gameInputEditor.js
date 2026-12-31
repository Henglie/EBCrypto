// The board owns immediate pointer/keyboard edits. Shared feedback owns status
// motion; native details and standard buttons use the application's controllers.
import { gameInputDeclaration, gameBoard, validateGameBoard, gameRowText, parseGameText, gameInputInvocation, gameRowsInvocation, playGameCell } from '../engine/domains/games.js';
import {
  gamePuzzleDeclaration, createBlankState, exampleState, validateState,
  serializeText, parseText, cycleGridCell, buildInvocation, puzzleError,
  countCryptarithmUniqueLetters,
  TAROT_MAJOR_ARCANA, PLAYING_CARD_SUITS, PLAYING_CARD_RANKS, PLAYING_CARD_SUIT_SYMBOLS,
  stepAndroidPattern, inspectAndroidPattern, generateCanonicalMagicSquare, inspectMagicSquare,
  toggleBiologyLifeCell, toggleMazeCell, describeSetCardSvg,
} from '../engine/domains/games.js';
import { animateFeedback } from './expressiveMotion.js';
import * as bullsHistoryContract from '../engine/domains/games.js';

const WORDS = {
  zh: { size: '棋盘尺寸', mode: '操作方式', edit: '编辑盘面', play: '试玩', clear: '清空棋盘', solved: '还原棋盘', example: '载入示例', text: '导入或查看文本', import: '导入棋盘', export: '更新文本', source: '棋盘文本', ready: '棋盘可以求解', imported: '已导入棋盘', cleared: '已清空棋盘', cell: (r, c) => `第 ${r} 行，第 ${c} 列`, on: '亮', off: '灭', blank: '空格', empty: '未填写', move: '只能移动空格相邻的数字', invalid: '请检查棋盘：', sudoku: '每行、每列、每宫数字不能重复。空格留空；12 阶可填 10/11/12 或 A/B/C。', lightsout: '编辑时点击单格开关灯；试玩时点击会翻转本格及上下左右四格。目标为全部熄灭。', taquin: '编辑时填写 0 到 N²−1，每个数字一次，0 表示唯一空格；试玩时点击相邻数字移动。', keyboard: '方向键移动焦点；Home/End 跳到行首/尾；Ctrl+Enter 求解。大棋盘可在框内横向滚动。', modeEdit: '已切换为编辑盘面', modePlay: '已切换为试玩', importError: '导入失败，原棋盘已保留：' },
  en: { size: 'Board size', mode: 'Interaction', edit: 'Edit board', play: 'Play', clear: 'Clear board', solved: 'Reset puzzle', example: 'Load example', text: 'Import or view text', import: 'Import board', export: 'Update text', source: 'Board text', ready: 'Board is ready to solve', imported: 'Board imported', cleared: 'Board cleared', cell: (r, c) => `Row ${r}, column ${c}`, on: 'On', off: 'Off', blank: 'Empty tile', empty: 'Not entered', move: 'Choose a tile next to the empty space', invalid: 'Check the board: ', sudoku: 'Each row, column and box uses each value once. Leave unknown cells empty; a 12×12 board accepts 10/11/12 or A/B/C.', lightsout: 'Edit toggles one light. Play toggles that light and its four orthogonal neighbours. The target is all lights off.', taquin: 'Enter every number 0 to N²−1 once. 0 is the only empty tile. In Play, click a neighbouring tile to move it.', keyboard: 'Arrow keys move focus; Home/End move within a row; Ctrl+Enter solves. Large boards scroll inside the frame.', modeEdit: 'Editing board', modePlay: 'Playing board', importError: 'Import failed; the previous board was kept: ' },
};
const node = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) if (value !== undefined && value !== null) el.setAttribute(key, String(value));
  for (const ch of children) {
    if (ch === undefined || ch === null || ch === false) continue;
    el.append(typeof ch === 'string' || typeof ch === 'number' ? document.createTextNode(String(ch)) : ch);
  }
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

const PUZZLE_WORDS = {
  zh: {
    rows: '行数', cols: '列数', length: '词长', firstLetter: '首字母', colors: '可用颜色',
    mode: '编辑模式', modeLetter: '输入字母', modeWall: '切换黑格 #',
    example: '载入示例', clear: '清空', rotate: '旋转外圈', addRow: '增加一行', remove: '删除',
    text: '导入或查看文本', import: '导入文本', export: '更新文本', source: '谜题文本',
    words: '词表（每行或逗号分隔）', optWords: '自定义词典（可选）',
    exact: '位置全对 (黑)', misplaced: '颜色对位置错 (白)',
    ready: '盘面有效，可直接求解。', imported: '已导入谜题盘面。', cleared: '已重置为空白盘面。',
    importError: '导入失败，保留原盘面：', invalid: '请检查输入：',
    hints: {
      minesweeper: '点击格子在未知 · / 线索 0..8 / 地雷 * / 墙格 # 间切换；键盘 0..8、*、#、Backspace 快捷填写；方向键移动。',
      fillapix: '点击格子在空白 · / 线索 0..9 / 预填黑格 # 间切换；线索表示邻域黑格总数，超界会即时标红。',
      boggle: '每格填 1 个字母（A–Z），输入自动跳下一格，支持粘贴多行字母矩阵；可展开自定义词典。',
      wordsearch: '上方填写字母/数字网格，下方填写待查找目标词（逗号或换行分隔，至少 1 词）。',
      crossword: '切换「输入字母」或「切换黑格 #」（右键或按 # 可随时切墙），下方填写候选词表。',
      wordle: '每行输入猜测字母并点击色块切换状态：灰（无 .）→ 黄（异位 Y）→ 绿（命中 G）。',
      motus: '设定词长与首字母，每行填写猜测并点击色块切换：灰（无 .）→ 黄（异位 Y）→ 红（命中 G）。',
      mastermind: '选择密码长度与可用色板（2..8 色），每行点击色钉循环选色并用 +/- 设定黑白反馈数。',
      spellingbee: '中心金色格为必含字母，外圈 6 格互不重复；修改中心字母会自动同步参数。',
      letterboxed: '在正方形四条边各填 3 个互不重复字母（共 12 字母），支持可选自定义词典。',
      tectonic: '切换「绘区域」刷选区域编号（0–9/A–Z）或「填数字」输入线索（1–9）；同区域不重复且八邻域不等。',
      'sudoku-regions': '切换「绘区域」划分 N 个等大区域，「填数字」填入已知线索（1–9 / A–G）。',
      'sudoku-regions-e2': '切换「绘区域」绘制区域（自动同步 regions 参数），「填数字」填写线索格。',
      'fillapix-e2': '正方网格每格为 0..9 线索，点击格位循环或直接按 0–9 键填写。',
      'sudoku-n': '选择阶数（4/6/8/9/10/12/16），填写线索 1–9 / A–G，空白留空。',
      'kakuro-grid': '点击选中单元格切换黑格 # / 空白可填格 · / 线索格（填写下和/右和），支持任意行列尺寸。',
      hexword: '错行六边形字母盘（奇偶行错位相邻 6 格），下方填写必含目标词表。',
      chess: 'FEN 模式：选棋子笔刷点击 8×8 棋盘落子并设行棋方/易位；UCI/SAN 模式直接输入着法。',
      set: '选择数量/颜色/形状/填充四项属性点击「添加牌」构建 3–20 张牌桌，点击已选卡牌上的 × 移除。',
      jotto: '每行输入猜测词并用 +/- 设定与目标词的公共字母数；可展开自定义词典。',
      cryptarithm: '逐项编辑等式左侧加减项与右侧和词，实时统计不同字母数（上限 10 个）。',
      hanoi: '通过 +/- 设定圆盘数（1–20）并点选起始柱与目标柱（A/B/C）。',
      'kakuro-combo': '设定目标和（1–45）与格数（1–9），点击下方 1–9 数字格切换排除状态。',
      pendu: '增减词长并在槽位填入已知字母（留空表示未知 .）。',
      scrabble: '编辑字母架（支持至多 2 个 ? 百搭牌），点击「加 ?」快速插入通配符。',
      longest: '输入 3–15 个可用字母以寻找词典中最长单词。',
      wordfind: '编辑字母架（至多 2 个 ?），可选填写限定词长与自定义词表。',
      card: '点击下方 4 花色 × 13 点数扑克矩阵快速查询对应纸牌，或输入人物名/法文名检索。',
    },
    fb: { absent: '无', present: '异位', correct: '命中' },
    sides: { top: '上边', right: '右边', bottom: '下边', left: '左边' },
  },
  en: {
    rows: 'Rows', cols: 'Cols', length: 'Length', firstLetter: 'Start letter', colors: 'Palette',
    mode: 'Mode', modeLetter: 'Type letters', modeWall: 'Toggle walls #',
    example: 'Load example', clear: 'Clear', rotate: 'Rotate outer', addRow: 'Add row', remove: 'Remove',
    text: 'Import or view text', import: 'Import', export: 'Update text', source: 'Puzzle text',
    words: 'Word list (one per line or comma-separated)', optWords: 'Custom dictionary (optional)',
    exact: 'Exact (Black)', misplaced: 'Misplaced (White)',
    ready: 'Puzzle is ready to solve.', imported: 'Puzzle imported.', cleared: 'Reset to blank puzzle.',
    importError: 'Import failed; kept previous state: ', invalid: 'Check puzzle: ',
    hints: {
      minesweeper: 'Click a cell to cycle unknown · / 0..8 / mine * / wall #; press 0..8, *, #, Backspace, or arrow keys.',
      fillapix: 'Click a cell to cycle blank · / 0..9 / filled #; invalid clues above neighborhood size are highlighted.',
      boggle: 'Enter one letter per tile (auto-advances) or paste a grid; optional custom dictionary below.',
      wordsearch: 'Fill the letter/digit grid above and enter target words below (at least 1 word).',
      crossword: 'Switch between typing letters and toggling black walls # (right-click or press #), then add candidate words.',
      wordle: 'Type each guess and click tiles to cycle Absent (.) -> Present (Y) -> Correct (G).',
      motus: 'Set word length and starting letter; click each tile state to cycle Absent (.) -> Present (Y) -> Correct (G).',
      mastermind: 'Pick code length and color palette (2..8), click pegs to cycle colors, and adjust Exact/Misplaced counts.',
      spellingbee: 'Center gold hex is required; all 7 letters must be unique. Changing center syncs the parameter.',
      letterboxed: 'Enter 3 distinct letters on each of the 4 square sides (12 unique letters total).',
      tectonic: 'Toggle Paint Region vs Fill Clue to draw contiguous regions and enter 1–9 clues.',
      'sudoku-regions': 'Toggle Paint Region to assign N equal-sized regions and Fill Clue for known digits.',
      'sudoku-regions-e2': 'Paint regions (auto-synced to the regions parameter) and fill known clue digits.',
      'fillapix-e2': 'Square 0..9 Fill-A-Pix grid: click cells to cycle or type digits 0–9 directly.',
      'sudoku-n': 'Choose board size (4/6/8/9/10/12/16) and fill digits 1–9 / A–G (leave blanks empty).',
      'kakuro-grid': 'Select any cell to switch Wall (#), Playable (.), or Clue (down/across sums).',
      hexword: 'Offset hex-grid letter board (odd rows shift half a tile) plus candidate word list.',
      chess: 'FEN mode: pick a piece brush and click squares on the 8×8 board; UCI/SAN edits move text.',
      set: 'Pick Count/Color/Shape/Shading and click Add Card (3–20 cards on table); click × to remove.',
      jotto: 'Enter each guess word and adjust common-letter count with +/-; optional dictionary below.',
      cryptarithm: 'Build word terms with +/- operator and result word; live unique-letter counter (max 10).',
      hanoi: 'Adjust disc count (1–20) and select From/To pegs (A/B/C); syncs solver parameters live.',
      'kakuro-combo': 'Set target sum (1–45), cell count (1–9), and toggle excluded digits 1–9.',
      pendu: 'Adjust word length and fill known letters in slots (blank = unknown dot).',
      scrabble: 'Edit letter rack (up to 2 ? wildcards); click +? to append a blank tile.',
      longest: 'Enter 3–15 available letters to find the longest matching words.',
      wordfind: 'Edit letter rack (up to 2 ?), optional target lengths, and optional custom dictionary.',
      card: 'Click any card in the 4×13 Suit × Rank matrix to look it up, or type a traditional figure name.',
    },
    fb: { absent: 'Absent', present: 'Present', correct: 'Correct' },
    sides: { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' },
  },
};

const MASTERMIND_PRESETS = ['R', 'G', 'B', 'Y', 'O', 'P', 'C', 'W'];

function resizeGridCells(cells, rows, cols, fill) {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (cells[r] && cells[r][c] !== undefined ? cells[r][c] : fill))
  );
}

function splitWordTokens(text, upper = false) {
  return String(text || '')
    .split(/[\r\n,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => (upper ? s.toUpperCase() : s.toLowerCase()));
}

function countWindowNeighbors(R, C, r, c, cells, includeSelf, blockedChar) {
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!includeSelf && dr === 0 && dc === 0) continue;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= R || nc >= C) continue;
    if (blockedChar && cells[nr][nc] === blockedChar) continue;
    n++;
  }
  return n;
}

export function attachGamePuzzleEditor({ container, input, fieldAreas = [], op, getParams = () => ({}), onParamsChange = () => {}, onRun = () => {}, onEdit = () => {}, locale = 'zh' }) {
  if (op?.inputEditor?.kind !== 'game-puzzle') return null;
  const spec = gamePuzzleDeclaration(op);
  if (!spec) return null;
  if (!document.querySelector('link[data-game-grid-styles]')) {
    const link = node('link', { rel: 'stylesheet', href: new URL('./gameInputEditor.css', import.meta.url).href, 'data-game-grid-styles': '' });
    document.head.append(link);
  }

  const lang = locale === 'zh' ? 'zh' : 'en';
  const W = PUZZLE_WORDS[lang];
  const uid = `game-puzzle-${++nextId}`;
  const isFieldCarrier = (spec.game === 'letterboxed' || spec.game === 'set') && fieldAreas.length > 0;
  const legacyFieldsBox = isFieldCarrier ? container.querySelector('.io-fields') : null;
  const fieldByKey = new Map();
  if (isFieldCarrier && Array.isArray(op.fields)) {
    op.fields.forEach((f, idx) => {
      const area = fieldAreas[idx]?.querySelector('.io-field-area');
      if (area) fieldByKey.set(f.key, area);
    });
  }

  let state = createBlankState(spec);
  let exampleIdx = 0;
  let crosswordWallMode = false;
  let regionEditMode = 'clue';
  let activeRegionBrush = spec.game === 'tectonic' ? '0' : 'A';
  let kakuroSel = { r: 0, c: 2 };
  let chessBrush = 'P';
  let setDraft = { count: '1', color: 'R', shape: 'S', shading: 'S' };
  let disposed = false;
  let writing = false;
  let lastCarrier = null;
  let lastFieldSnap = '';
  let carrierError = null;
  let statusStop = null;

  const root = node('section', {
    class: 'game-input-editor game-puzzle-editor',
    'data-game': spec.game,
    'data-archetype': spec.archetype,
    'aria-label': op.name || spec.game,
  });
  const toolbar = node('div', { class: 'game-grid-toolbar' });
  const hint = node('p', { class: 'game-grid-hint', id: uid + '-hint' }, W.hints[spec.game] || '');
  const stage = node('div', { class: 'game-puzzle-stage' });
  const status = node('p', {
    class: 'game-grid-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', id: uid + '-status',
  });
  const details = node('details', { class: 'game-grid-source' });
  details.append(node('summary', {}, W.text));
  const sourceArea = isFieldCarrier
    ? node('textarea', { class: 'game-grid-text', rows: 5, spellcheck: 'false', 'aria-label': W.source, 'data-puzzle-text': '' })
    : input;
  const sourceActions = node('div', { class: 'game-grid-toolbar' });
  const importBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-import': '' }, W.import);
  const exportBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-export': '' }, W.export);
  sourceActions.append(importBtn, exportBtn);
  details.append(sourceArea, sourceActions);

  const exampleBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-example': '', 'data-game-example': '' }, W.example);
  const clearBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-clear': '', 'data-game-clear': '' }, W.clear);
  toolbar.append(exampleBtn, clearBtn);
  root.append(toolbar, hint, stage, status, details);

  function notify(msg, isError = false) {
    statusStop?.();
    status.textContent = msg;
    status.classList.toggle('error', isError);
    status.dataset.valid = String(!isError);
    statusStop = animateFeedback(status);
  }

  function fieldSnapText() {
    if (!isFieldCarrier) return '';
    if (spec.game === 'set') {
      return (op.fields || []).map(f => (fieldByKey.get(f.key)?.value || '').trim()).filter(Boolean).join(' ').trim();
    }
    return (spec.sideOrder || ['top', 'left', 'right', 'bottom']).map(k => (fieldByKey.get(k)?.value || '').trim()).join(' ').trim();
  }

  function readCarrierText() {
    if (isFieldCarrier) {
      const fSnap = fieldSnapText();
      return fSnap || sourceArea.value || '';
    }
    return String(input?.value ?? '');
  }

  function writeCarrier(text) {
    writing = true;
    lastCarrier = text;
    carrierError = null;
    try {
      if (isFieldCarrier) {
        sourceArea.value = text;
        if (spec.game === 'letterboxed') {
          for (const side of ['top', 'left', 'right', 'bottom']) {
            const area = fieldByKey.get(side);
            if (area) area.value = (state.sides[side] || []).join('').toLowerCase();
          }
        } else if (spec.game === 'set') {
          const cards = Array.isArray(state.cards) ? state.cards : [];
          (op.fields || []).forEach((f, idx) => {
            const area = fieldByKey.get(f.key);
            if (area) {
              const c = cards[idx];
              area.value = c ? `${c.count}${c.color}${c.shape}${c.shading}` : '';
            }
          });
        }
        lastFieldSnap = fieldSnapText();
        const firstKey = spec.game === 'set' ? op.fields?.[0]?.key : 'top';
        const first = firstKey ? fieldByKey.get(firstKey) : null;
        first?.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (input) {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      onEdit();
    } finally {
      writing = false;
    }
  }

  function syncEditorParams() {
    const cur = getParams() || {};
    const patch = {};
    if (spec.game === 'spellingbee' && /^[A-ZÀ-Ÿ]$/.test(state.center || '')) {
      const want = state.center.toLowerCase();
      if (String(cur.center || '').toLowerCase() !== want) patch.center = want;
    } else if (spec.game === 'sudoku-regions-e2' && Array.isArray(state.regions)) {
      const want = state.regions.map(r => r.join('')).join('\n');
      if (String(cur.regions || '') !== want) patch.regions = want;
    } else if (spec.game === 'hanoi') {
      if (String(cur.n ?? '') !== String(state.discs)) patch.n = String(state.discs);
      if (String(cur.from ?? '') !== String(state.from)) patch.from = state.from;
      if (String(cur.to ?? '') !== String(state.to)) patch.to = state.to;
    } else if (spec.game === 'kakuro-combo') {
      if (String(cur.sum ?? '') !== String(state.sum)) patch.sum = String(state.sum);
      if (String(cur.len ?? '') !== String(state.len)) patch.len = String(state.len);
      const exclStr = (state.excluded || []).join('');
      if (String(cur.excl ?? '') !== exclStr) patch.excl = exclStr;
    } else if (spec.game === 'pendu') {
      const pat = (state.cells || []).map(c => c || '.').join('');
      if (String(cur.pat ?? '') !== pat) patch.pat = pat;
    } else if (spec.game === 'scrabble') {
      const rack = (state.tiles || []).join('');
      if (String(cur.rack ?? '') !== rack) patch.rack = rack;
    } else if (spec.game === 'longest') {
      const letters = (state.tiles || []).join('');
      if (String(cur.letters ?? '') !== letters) patch.letters = letters;
    } else if (spec.game === 'countdown') {
      const nums = (state.tiles || []).join(' ');
      if (String(cur.nums ?? '') !== nums) patch.nums = nums;
      if (String(cur.target ?? '') !== String(state.target ?? '')) patch.target = String(state.target ?? '');
    } else if (spec.game === 'magic-square') {
      if (String(cur.n ?? '') !== String(state.size ?? 3)) patch.n = String(state.size ?? 3);
    } else if (spec.game === 'biology') {
      if (state.mode && String(cur.mode ?? '') !== String(state.mode)) patch.mode = state.mode;
      if (state.mode === 'life') {
        if (String(cur.steps ?? '') !== String(state.steps ?? 1)) patch.steps = String(state.steps ?? 1);
      }
    } else if (spec.game === 'maze') {
      if (String(cur.w ?? '') !== String(state.cols ?? 5)) patch.w = String(state.cols ?? 5);
      if (String(cur.h ?? '') !== String(state.rows ?? 5)) patch.h = String(state.rows ?? 5);
    }
    if (Object.keys(patch).length) onParamsChange(patch);
  }

  function validateAndCommit({ write = true, silent = false } = {}) {
    if (disposed) return null;
    try {
      syncEditorParams();
      const nextParams = getParams();
      validateState(spec, state, nextParams);
      const text = serializeText(spec, state, nextParams);
      if (write) writeCarrier(text);
      if (!silent) notify(W.ready, false);
      return text;
    } catch (err) {
      notify(W.invalid + puzzleError(err, lang), true);
      return null;
    }
  }

  function makeSelect(labelText, values, current, onChange, attr) {
    const wrap = node('label', { class: 'game-puzzle-ctl' }, labelText);
    const sel = node('select', { [attr]: '' });
    for (const v of values) {
      const opt = node('option', { value: v }, String(v));
      if (String(v) === String(current)) opt.selected = true;
      sel.append(opt);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    wrap.append(sel);
    return wrap;
  }

  function makeOptWordsBox(upper = false, required = false) {
    const textVal = (state.words || []).join('\n');
    const ta = node('textarea', {
      class: 'game-grid-text game-puzzle-words',
      rows: required ? 4 : 3,
      spellcheck: 'false',
      'data-puzzle-words': '',
      placeholder: upper ? 'CAT\nDOG\nSTAR' : 'word1\nword2',
    });
    ta.value = textVal;
    ta.addEventListener('input', () => {
      state.words = splitWordTokens(ta.value, upper);
      validateAndCommit();
    });
    if (required) {
      const box = node('div', { class: 'game-puzzle-words-box' });
      const lbl = node('label', { class: 'game-puzzle-words-label' }, `${W.words} (${state.words.length})`);
      ta.addEventListener('input', () => { lbl.textContent = `${W.words} (${state.words.length})`; });
      box.append(lbl, ta);
      return box;
    }
    const det = node('details', { class: 'game-puzzle-opt-words' });
    if (state.words.length > 0) det.open = true;
    const sum = node('summary', {}, `${W.optWords}${state.words.length ? ` (${state.words.length})` : ''}`);
    ta.addEventListener('input', () => {
      sum.textContent = `${W.optWords}${state.words.length ? ` (${state.words.length})` : ''}`;
    });
    det.append(sum, ta);
    return det;
  }

  function moveGridFocus(gridEl, r, c, rows, cols, key) {
    let nr = r, nc = c;
    if (key === 'ArrowUp') nr = Math.max(0, r - 1);
    else if (key === 'ArrowDown') nr = Math.min(rows - 1, r + 1);
    else if (key === 'ArrowLeft') nc = Math.max(0, c - 1);
    else if (key === 'ArrowRight') nc = Math.min(cols - 1, c + 1);
    else return false;
    gridEl.querySelector(`[data-cell="${nr},${nc}"]`)?.focus();
    return true;
  }

  function renderGridArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const rowVals = Array.isArray(spec.allowedSizes) ? spec.allowedSizes : Array.from({ length: spec.maxRows - spec.minRows + 1 }, (_, i) => spec.minRows + i);
    const colVals = Array.isArray(spec.allowedSizes) ? spec.allowedSizes : Array.from({ length: spec.maxCols - spec.minCols + 1 }, (_, i) => spec.minCols + i);
    const defaultFill = spec.game === 'fillapix-e2' ? '0' : (spec.game === 'boggle' || spec.game === 'wordsearch' ? 'A' : '.');

    const resize = (nr, nc) => {
      let rows = Number(nr), cols = spec.squareOnly ? Number(nr) : Number(nc);
      if (rows * cols > spec.maxCells) cols = Math.max(spec.minCols, Math.floor(spec.maxCells / rows));
      state.rows = rows;
      state.cols = cols;
      state.cells = resizeGridCells(state.cells, rows, cols, defaultFill);
      render();
      validateAndCommit();
    };
    if (spec.squareOnly) {
      controls.append(makeSelect(lang === 'zh' ? '阶数 N×N' : 'Size N×N', rowVals, state.rows, v => resize(v, v), 'data-puzzle-rows'));
    } else {
      controls.append(
        makeSelect(W.rows, rowVals, state.rows, v => resize(v, state.cols), 'data-puzzle-rows'),
        makeSelect(W.cols, colVals, state.cols, v => resize(state.rows, v), 'data-puzzle-cols'),
      );
    }

    if (spec.game === 'crossword') {
      const mWrap = node('label', { class: 'game-puzzle-ctl' }, W.mode);
      const mSel = node('select', { 'data-puzzle-cw-mode': '' });
      mSel.append(
        node('option', { value: 'letter' }, W.modeLetter),
        node('option', { value: 'wall' }, W.modeWall),
      );
      mSel.value = crosswordWallMode ? 'wall' : 'letter';
      mSel.addEventListener('change', () => { crosswordWallMode = mSel.value === 'wall'; render(); });
      mWrap.append(mSel);
      controls.append(mWrap);
    }

    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const grid = node('div', {
      class: `game-grid game-puzzle-grid game-puzzle-grid--${spec.game}`,
      role: 'grid',
      'aria-rowcount': state.rows,
      'aria-colcount': state.cols,
    });

    const isCycleButton = spec.game === 'minesweeper' || spec.game === 'fillapix' || spec.game === 'fillapix-e2' || (spec.game === 'crossword' && crosswordWallMode);
    const includeCenter = (getParams()?.center ?? 'include') !== 'exclude';

    for (let r = 0; r < state.rows; r++) {
      const rowEl = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < state.cols; c++) {
        const val = state.cells[r][c];
        const cellWrap = node('div', { class: 'game-grid-cell', role: 'gridcell', 'aria-rowindex': r + 1, 'aria-colindex': c + 1 });
        let ctrl;
        if (isCycleButton) {
          ctrl = node('button', {
            type: 'button',
            class: 'game-grid-value game-puzzle-cell-btn',
            'data-cell': `${r},${c}`,
            'data-val': val,
            'aria-label': `(${r + 1},${c + 1}): ${val}`,
          }, val === '.' ? '·' : val);
          if (spec.game === 'minesweeper' && /^[0-8]$/.test(val)) {
            ctrl.dataset.clue = val;
            const avail = countWindowNeighbors(state.rows, state.cols, r, c, state.cells, false, '#');
            if (Number(val) > avail) ctrl.setAttribute('aria-invalid', 'true');
          }
          if (spec.game === 'fillapix' && /^[0-9]$/.test(val)) {
            const maxW = countWindowNeighbors(state.rows, state.cols, r, c, state.cells, includeCenter, null);
            if (Number(val) > maxW) ctrl.setAttribute('aria-invalid', 'true');
          }
          if (val === '*') ctrl.classList.add('is-mine');
          if (val === '#') ctrl.classList.add('is-wall');
          ctrl.addEventListener('click', () => {
            state = cycleGridCell(spec, state, r, c);
            render();
            validateAndCommit();
            stage.querySelector(`[data-cell="${r},${c}"]`)?.focus();
          });
          ctrl.addEventListener('contextmenu', e => {
            e.preventDefault();
            if (spec.game === 'minesweeper') state.cells[r][c] = state.cells[r][c] === '*' ? '.' : '*';
            else if (spec.game === 'fillapix' || spec.game === 'fillapix-e2') state.cells[r][c] = '.';
            else state.cells[r][c] = state.cells[r][c] === '#' ? '.' : '#';
            render();
            validateAndCommit();
          });
          ctrl.addEventListener('keydown', e => {
            if (moveGridFocus(grid, r, c, state.rows, state.cols, e.key)) { e.preventDefault(); return; }
            if (spec.game === 'minesweeper') {
              if (/^[0-8]$/.test(e.key)) { state.cells[r][c] = e.key; }
              else if (e.key === '*' || e.key === 'f' || e.key === 'F') { state.cells[r][c] = '*'; }
              else if (e.key === '#' || e.key === 'x' || e.key === 'X') { state.cells[r][c] = '#'; }
              else if (e.key === '.' || e.key === '?' || e.key === 'Backspace' || e.key === 'Delete') { state.cells[r][c] = '.'; }
              else return;
            } else if (spec.game === 'fillapix' || spec.game === 'fillapix-e2') {
              if (/^[0-9]$/.test(e.key)) { state.cells[r][c] = e.key; }
              else if (e.key === '.' || e.key === '?' || e.key === 'Backspace' || e.key === 'Delete') { state.cells[r][c] = '.'; }
              else return;
            } else {
              if (e.key === '#' || e.key === ' ') { state.cells[r][c] = state.cells[r][c] === '#' ? '.' : '#'; }
              else if (/^[a-zA-Z]$/.test(e.key)) { state.cells[r][c] = e.key.toUpperCase(); }
              else if (e.key === '.' || e.key === 'Backspace' || e.key === 'Delete') { state.cells[r][c] = '.'; }
              else return;
            }
            e.preventDefault();
            render();
            validateAndCommit();
            stage.querySelector(`[data-cell="${r},${c}"]`)?.focus();
          });
        } else {
          ctrl = node('input', {
            type: 'text',
            class: 'game-grid-value game-puzzle-cell-inp',
            'data-cell': `${r},${c}`,
            maxlength: '1',
            autocomplete: 'off',
            spellcheck: 'false',
            'aria-label': `(${r + 1},${c + 1})`,
          });
          ctrl.value = (spec.game === 'crossword' || spec.game === 'sudoku-n') && val === '.' ? '' : val;
          if (val === '#') ctrl.classList.add('is-wall');
          ctrl.addEventListener('input', () => {
            const raw = ctrl.value.trim().toUpperCase();
            if (spec.game === 'crossword') {
              state.cells[r][c] = raw === '#' ? '#' : (/^[A-Z]$/.test(raw) ? raw : '.');
              ctrl.classList.toggle('is-wall', state.cells[r][c] === '#');
              ctrl.value = state.cells[r][c] === '.' ? '' : state.cells[r][c];
            } else if (spec.game === 'sudoku-n') {
              const ch = raw.slice(-1);
              const allowZero = state.rows === 10 || state.cols === 10;
              const validSudokuChar = allowZero ? /^[0-9A-G]$/ : /^[1-9A-G]$/;
              state.cells[r][c] = validSudokuChar.test(ch) ? ch : '.';
              ctrl.value = state.cells[r][c] === '.' ? '' : state.cells[r][c];
            } else {
              state.cells[r][c] = raw.slice(-1);
              ctrl.value = state.cells[r][c];
            }
            validateAndCommit();
            if (raw.length >= 1) {
              const nextIdx = r * state.cols + c + 1;
              if (nextIdx < state.rows * state.cols) {
                const nr = Math.floor(nextIdx / state.cols), nc = nextIdx % state.cols;
                grid.querySelector(`[data-cell="${nr},${nc}"]`)?.focus();
              }
            }
          });
          ctrl.addEventListener('contextmenu', e => {
            if (spec.game !== 'crossword') return;
            e.preventDefault();
            state.cells[r][c] = state.cells[r][c] === '#' ? '.' : '#';
            render();
            validateAndCommit();
          });
          ctrl.addEventListener('keydown', e => {
            if (moveGridFocus(grid, r, c, state.rows, state.cols, e.key)) { e.preventDefault(); return; }
            if (spec.game === 'crossword' && (e.key === 'Backspace' || e.key === 'Delete') && !ctrl.value) {
              state.cells[r][c] = '.';
              ctrl.classList.remove('is-wall');
              validateAndCommit();
            }
          });
          ctrl.addEventListener('paste', e => {
            const clip = e.clipboardData?.getData('text/plain');
            if (clip && (clip.includes('\n') || clip.trim().length > 1)) {
              e.preventDefault();
              importText(clip);
            }
          });
        }
        cellWrap.append(ctrl);
        rowEl.append(cellWrap);
      }
      grid.append(rowEl);
    }
    scroll.append(grid);
    stage.append(controls, scroll);
    if (spec.game === 'boggle') stage.append(makeOptWordsBox(false, false));
    if (spec.game === 'wordsearch' || spec.game === 'crossword') stage.append(makeOptWordsBox(true, true));
  }

  function renderTileFeedbackArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
    controls.append(makeSelect(W.length, lens, state.length, v => {
      const nextLen = Number(v);
      state.length = nextLen;
      state.rows = state.rows.map(row => {
        const g = (row.guess || '').padEnd(nextLen, 'a').slice(0, nextLen);
        const fb = Array.from({ length: nextLen }, (_, i) => row.feedback[i] || 'absent');
        if (spec.game === 'motus' && state.firstLetter) {
          fb[0] = 'correct';
          return { guess: state.firstLetter + g.slice(1), feedback: fb };
        }
        return { guess: g, feedback: fb };
      });
      render();
      validateAndCommit();
    }, 'data-puzzle-length'));

    if (spec.game === 'motus') {
      const flWrap = node('label', { class: 'game-puzzle-ctl' }, W.firstLetter);
      const flInp = node('input', {
        type: 'text', class: 'game-puzzle-single-inp', maxlength: '1', autocomplete: 'off', spellcheck: 'false', 'data-puzzle-first': '',
      });
      flInp.value = (state.firstLetter || '').toUpperCase();
      flInp.addEventListener('input', () => {
        const ch = flInp.value.trim().toLowerCase().slice(-1);
        state.firstLetter = ch;
        flInp.value = ch.toUpperCase();
        validateAndCommit();
      });
      flWrap.append(flInp);
      controls.append(flWrap);
    }

    const addBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-add-row': '' }, W.addRow);
    addBtn.disabled = state.rows.length >= spec.maxRows;
    addBtn.addEventListener('click', () => {
      if (state.rows.length >= spec.maxRows) return;
      const first = spec.game === 'motus' ? (state.firstLetter || 'a') : 'a';
      const guess = spec.game === 'motus' ? first + 'a'.repeat(state.length - 1) : 'a'.repeat(state.length);
      const fb = Array.from({ length: state.length }, (_, i) => (spec.game === 'motus' && i === 0 ? 'correct' : 'absent'));
      state.rows.push({ guess, feedback: fb });
      render();
      validateAndCommit();
      stage.querySelector(`[data-tile="${state.rows.length - 1},0"]`)?.focus();
    });
    controls.append(addBtn);

    const rowsWrap = node('div', { class: 'game-puzzle-tile-rows' });
    state.rows.forEach((row, rIdx) => {
      const rowEl = node('div', { class: 'game-puzzle-tile-row', 'data-puzzle-row': rIdx });
      const chars = [...row.guess.padEnd(state.length, ' ')].slice(0, state.length);
      for (let cIdx = 0; cIdx < state.length; cIdx++) {
        const fbState = row.feedback[cIdx] || 'absent';
        const tile = node('div', { class: 'game-puzzle-tile', 'data-state': fbState, 'data-game-style': spec.game });
        const inp = node('input', {
          type: 'text', class: 'game-puzzle-tile-inp', maxlength: '1', autocomplete: 'off', spellcheck: 'false',
          'data-tile': `${rIdx},${cIdx}`, 'aria-label': `Row ${rIdx + 1} Col ${cIdx + 1}`,
        });
        inp.value = chars[cIdx] === ' ' ? '' : chars[cIdx].toUpperCase();
        inp.addEventListener('input', () => {
          const ch = inp.value.trim().toLowerCase().slice(-1);
          const arr = [...row.guess.padEnd(state.length, ' ')].slice(0, state.length);
          arr[cIdx] = ch || ' ';
          row.guess = arr.join('').trimEnd();
          inp.value = ch.toUpperCase();
          validateAndCommit();
          if (ch && cIdx + 1 < state.length) {
            rowsWrap.querySelector(`[data-tile="${rIdx},${cIdx + 1}"]`)?.focus();
          }
        });
        inp.addEventListener('paste', e => {
          const clip = (e.clipboardData?.getData('text/plain') || '').trim().toLowerCase();
          if (clip.length >= state.length && /^[a-zà-ÿ]+$/i.test(clip.slice(0, state.length))) {
            e.preventDefault();
            row.guess = clip.slice(0, state.length);
            render();
            validateAndCommit();
          }
        });
        inp.addEventListener('keydown', e => {
          if (e.key === 'Backspace' && !inp.value && cIdx > 0) {
            rowsWrap.querySelector(`[data-tile="${rIdx},${cIdx - 1}"]`)?.focus();
          }
        });
        const stateBtn = node('button', {
          type: 'button', class: 'game-puzzle-tile-state', 'data-state': fbState, 'data-tile-state': `${rIdx},${cIdx}`,
          'aria-label': `${W.fb[fbState]} (${rIdx + 1},${cIdx + 1})`,
          title: W.fb[fbState],
        }, fbState === 'correct' ? 'G' : fbState === 'present' ? 'Y' : '·');
        stateBtn.addEventListener('click', () => {
          state = cycleGridCell(spec, state, rIdx, cIdx);
          render();
          validateAndCommit();
          stage.querySelector(`[data-tile-state="${rIdx},${cIdx}"]`)?.focus();
        });
        tile.append(inp, stateBtn);
        rowEl.append(tile);
      }
      const remBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-remove-row': rIdx }, W.remove);
      remBtn.disabled = state.rows.length <= 1;
      remBtn.addEventListener('click', () => {
        if (state.rows.length <= 1) return;
        state.rows.splice(rIdx, 1);
        render();
        validateAndCommit();
      });
      rowEl.append(remBtn);
      rowsWrap.append(rowEl);
    });

    stage.append(controls, rowsWrap);
    if (spec.game === 'motus') stage.append(makeOptWordsBox(false, false));
  }

  function renderPegHistoryArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
    controls.append(makeSelect(W.length, lens, state.length, v => {
      const nextLen = Number(v);
      state.length = nextLen;
      state.rows = state.rows.map(row => {
        const guess = Array.from({ length: nextLen }, (_, i) => row.guess[i] || state.alphabet[0]);
        const black = Math.min(row.black, nextLen);
        const white = Math.min(row.white, nextLen - black);
        return { guess, black, white };
      });
      render();
      validateAndCommit();
    }, 'data-puzzle-length'));

    const addBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-add-row': '' }, W.addRow);
    addBtn.disabled = state.rows.length >= spec.maxRows;
    addBtn.addEventListener('click', () => {
      if (state.rows.length >= spec.maxRows) return;
      state.rows.push({ guess: Array.from({ length: state.length }, () => state.alphabet[0]), black: 0, white: 0 });
      render();
      validateAndCommit();
    });
    controls.append(addBtn);

    const paletteBar = node('div', { class: 'game-puzzle-palette', role: 'group', 'aria-label': W.colors });
    paletteBar.append(node('span', { class: 'game-puzzle-palette-label' }, `${W.colors}:`));
    const allChoices = [...new Set([...MASTERMIND_PRESETS, ...state.alphabet])];
    for (const sym of allChoices) {
      const active = state.alphabet.includes(sym);
      const chip = node('button', {
        type: 'button', class: 'game-puzzle-peg game-puzzle-peg-chip',
        'data-peg': sym, 'aria-pressed': String(active),
        'aria-label': `${sym}`,
      }, sym);
      chip.addEventListener('click', () => {
        if (active) {
          if (state.alphabet.length <= spec.minColors) return;
          state.alphabet = state.alphabet.filter(c => c !== sym);
          for (const row of state.rows) {
            row.guess = row.guess.map(c => (c === sym ? state.alphabet[0] : c));
          }
        } else {
          if (state.alphabet.length >= spec.maxColors) return;
          state.alphabet = [...state.alphabet, sym];
        }
        render();
        validateAndCommit();
      });
      paletteBar.append(chip);
    }

    const rowsWrap = node('div', { class: 'game-puzzle-peg-rows' });
    state.rows.forEach((row, rIdx) => {
      const rowEl = node('div', { class: 'game-puzzle-peg-row', 'data-puzzle-row': rIdx });
      const pegsBox = node('div', { class: 'game-puzzle-pegs' });
      row.guess.forEach((peg, cIdx) => {
        const pegBtn = node('button', {
          type: 'button', class: 'game-puzzle-peg', 'data-peg': peg, 'data-peg-pos': `${rIdx},${cIdx}`,
          'aria-label': `Row ${rIdx + 1} Peg ${cIdx + 1}: ${peg}`,
        }, peg);
        pegBtn.addEventListener('click', () => {
          const idx = state.alphabet.indexOf(peg);
          row.guess[cIdx] = state.alphabet[(idx + 1) % state.alphabet.length];
          render();
          validateAndCommit();
          stage.querySelector(`[data-peg-pos="${rIdx},${cIdx}"]`)?.focus();
        });
        pegsBox.append(pegBtn);
      });

      const makeStepper = (label, key, maxFn) => {
        const box = node('div', { class: 'game-puzzle-stepper' });
        const dec = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': `${label} -` }, '-');
        const val = node('span', { class: 'game-puzzle-step-val', 'data-step': `${rIdx},${key}` }, `${label === W.exact ? 'B' : 'W'}:${row[key]}`);
        const inc = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': `${label} +` }, '+');
        dec.disabled = row[key] <= 0;
        inc.disabled = row[key] >= maxFn();
        dec.addEventListener('click', () => { if (row[key] > 0) { row[key]--; render(); validateAndCommit(); } });
        inc.addEventListener('click', () => { if (row[key] < maxFn()) { row[key]++; render(); validateAndCommit(); } });
        box.append(dec, val, inc);
        return box;
      };

      const remBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-remove-row': rIdx }, W.remove);
      remBtn.disabled = state.rows.length <= 1;
      remBtn.addEventListener('click', () => {
        if (state.rows.length <= 1) return;
        state.rows.splice(rIdx, 1);
        render();
        validateAndCommit();
      });

      rowEl.append(
        pegsBox,
        makeStepper(W.exact, 'black', () => state.length - row.white),
        makeStepper(W.misplaced, 'white', () => state.length - row.black),
        remBtn,
      );
      rowsWrap.append(rowEl);
    });

    stage.append(controls, paletteBar, rowsWrap);
  }

  function renderHoneycombArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const rotBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-rotate': '' }, W.rotate);
    rotBtn.addEventListener('click', () => {
      state.outer = [state.outer[5], ...state.outer.slice(0, 5)];
      render();
      validateAndCommit();
    });
    controls.append(rotBtn);

    const all7 = [state.center, ...state.outer];
    const counts = new Map();
    for (const ch of all7) counts.set(ch, (counts.get(ch) || 0) + 1);

    const makeHex = (val, isCenter, outerIdx) => {
      const hex = node('div', { class: 'game-puzzle-hex' + (isCenter ? ' is-center' : '') });
      const inp = node('input', {
        type: 'text', class: 'game-puzzle-hex-inp', maxlength: '1', autocomplete: 'off', spellcheck: 'false',
        'data-hex': isCenter ? 'center' : `outer-${outerIdx}`,
        'aria-label': isCenter ? 'Center letter' : `Outer letter ${outerIdx + 1}`,
      });
      inp.value = val || '';
      if (!val || (counts.get(val) || 0) > 1) inp.setAttribute('aria-invalid', 'true');
      inp.addEventListener('input', () => {
        const ch = inp.value.trim().toUpperCase().slice(-1);
        if (isCenter) state.center = ch;
        else state.outer[outerIdx] = ch;
        render();
        validateAndCommit();
        stage.querySelector(`[data-hex="${isCenter ? 'center' : `outer-${outerIdx}`}"]`)?.focus();
      });
      hex.append(inp);
      return hex;
    };

    const hive = node('div', { class: 'game-puzzle-hive' });
    const r0 = node('div', { class: 'game-puzzle-hive-row' }, makeHex(state.outer[0], false, 0), makeHex(state.outer[1], false, 1));
    const r1 = node('div', { class: 'game-puzzle-hive-row' }, makeHex(state.outer[5], false, 5), makeHex(state.center, true, -1), makeHex(state.outer[2], false, 2));
    const r2 = node('div', { class: 'game-puzzle-hive-row' }, makeHex(state.outer[4], false, 4), makeHex(state.outer[3], false, 3));
    hive.append(r0, r1, r2);

    stage.append(controls, hive, makeOptWordsBox(false, false));
  }

  function renderLetterboxArchetype() {
    const all12 = [...state.sides.top, ...state.sides.right, ...state.sides.bottom, ...state.sides.left];
    const counts = new Map();
    for (const ch of all12) counts.set(ch, (counts.get(ch) || 0) + 1);
    const order = [
      ['top', 0], ['top', 1], ['top', 2],
      ['right', 0], ['right', 1], ['right', 2],
      ['bottom', 0], ['bottom', 1], ['bottom', 2],
      ['left', 0], ['left', 1], ['left', 2],
    ];

    const makeTile = (side, idx) => {
      const val = state.sides[side][idx] || '';
      const inp = node('input', {
        type: 'text', class: 'game-puzzle-box-inp', maxlength: '1', autocomplete: 'off', spellcheck: 'false',
        'data-side': `${side}-${idx}`, 'aria-label': `${W.sides[side]} ${idx + 1}`,
      });
      inp.value = val;
      if (!val || (counts.get(val) || 0) > 1) inp.setAttribute('aria-invalid', 'true');
      inp.addEventListener('input', () => {
        const ch = inp.value.trim().toUpperCase().slice(-1);
        state.sides[side][idx] = ch;
        render();
        validateAndCommit();
        const pos = order.findIndex(([s, i]) => s === side && i === idx);
        const nextPos = ch && pos >= 0 && pos + 1 < order.length ? order[pos + 1] : [side, idx];
        stage.querySelector(`[data-side="${nextPos[0]}-${nextPos[1]}"]`)?.focus();
      });
      return inp;
    };

    const square = node('div', { class: 'game-puzzle-letterbox' });
    const topBar = node('div', { class: 'game-puzzle-lb-edge is-horiz is-top' }, makeTile('top', 0), makeTile('top', 1), makeTile('top', 2));
    const leftBar = node('div', { class: 'game-puzzle-lb-edge is-vert is-left' }, makeTile('left', 0), makeTile('left', 1), makeTile('left', 2));
    const center = node('div', { class: 'game-puzzle-lb-center', 'aria-hidden': 'true' }, '3×4');
    const rightBar = node('div', { class: 'game-puzzle-lb-edge is-vert is-right' }, makeTile('right', 0), makeTile('right', 1), makeTile('right', 2));
    const bottomBar = node('div', { class: 'game-puzzle-lb-edge is-horiz is-bottom' }, makeTile('bottom', 0), makeTile('bottom', 1), makeTile('bottom', 2));
    const middle = node('div', { class: 'game-puzzle-lb-mid' }, leftBar, center, rightBar);
    square.append(topBar, middle, bottomBar);

    stage.append(square, makeOptWordsBox(false, false));
  }

  function makeStepper(label, value, min, max, onChange, attr) {
    const wrap = node('div', { class: 'game-puzzle-stepper', [attr]: '' });
    const dec = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': `${label} -` }, '−');
    const valEl = node('span', { class: 'game-puzzle-step-val' }, `${label}:${value}`);
    const inc = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': `${label} +` }, '+');
    dec.disabled = value <= min;
    inc.disabled = value >= max;
    dec.addEventListener('click', () => { if (value > min) onChange(value - 1); });
    inc.addEventListener('click', () => { if (value < max) onChange(value + 1); });
    wrap.append(dec, valEl, inc);
    return wrap;
  }

  function renderRegionGridArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const sizes = Array.from({ length: spec.maxSize - spec.minSize + 1 }, (_, i) => spec.minSize + i);
    const palette = spec.game === 'tectonic'
      ? Array.from({ length: Math.min(20, state.size * 2) }, (_, i) => (i < 10 ? String(i) : String.fromCharCode(55 + i)))
      : Array.from({ length: state.size }, (_, i) => String.fromCharCode(65 + i));
    if (!palette.includes(activeRegionBrush)) activeRegionBrush = palette[0];

    controls.append(makeSelect(lang === 'zh' ? '阶数 N×N' : 'Size N×N', sizes, state.size, v => {
      const n = Number(v);
      state.size = n;
      const fillReg = spec.game === 'tectonic' ? '0' : 'A';
      state.regions = resizeGridCells(state.regions, n, n, fillReg);
      state.clues = resizeGridCells(state.clues, n, n, '.');
      render();
      validateAndCommit();
    }, 'data-puzzle-size'));

    const modeSel = makeSelect(W.mode, ['clue', 'region'], regionEditMode, v => {
      regionEditMode = v;
      render();
    }, 'data-puzzle-region-mode');
    modeSel.querySelectorAll('option').forEach(o => {
      o.textContent = o.value === 'clue' ? (lang === 'zh' ? '填数字线索' : 'Fill clues') : (lang === 'zh' ? '绘区域编号' : 'Paint regions');
    });
    controls.append(modeSel);

    const brushBar = node('div', { class: 'game-puzzle-palette' });
    if (regionEditMode === 'region') {
      brushBar.append(node('span', { class: 'game-puzzle-palette-label' }, lang === 'zh' ? '当前区域笔刷：' : 'Region brush: '));
      for (const id of palette) {
        const b = node('button', {
          type: 'button', class: 'chip-btn game-puzzle-region-chip',
          'aria-pressed': String(activeRegionBrush === id),
          'data-region-brush': id,
        }, id);
        b.addEventListener('click', () => { activeRegionBrush = id; render(); });
        brushBar.append(b);
      }
    }

    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const grid = node('div', { class: 'game-grid game-puzzle-grid game-puzzle-region-grid', role: 'grid' });
    for (let r = 0; r < state.size; r++) {
      const rowEl = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < state.size; c++) {
        const regId = state.regions[r][c];
        const clue = state.clues[r][c];
        const cellWrap = node('div', {
          class: 'game-grid-cell game-puzzle-region-cell',
          role: 'gridcell',
          'data-reg-idx': String(Math.max(0, palette.indexOf(regId)) % 8),
        });
        if (r > 0 && state.regions[r - 1][c] !== regId) cellWrap.classList.add('reg-top');
        if (c > 0 && state.regions[r][c - 1] !== regId) cellWrap.classList.add('reg-left');
        const badge = node('span', { class: 'game-puzzle-reg-badge', 'aria-hidden': 'true' }, regId);
        if (regionEditMode === 'region') {
          const btn = node('button', {
            type: 'button', class: 'game-grid-value game-puzzle-region-btn',
            'data-cell': `${r},${c}`,
            'aria-label': `(${r + 1},${c + 1}) ${regId}`,
          }, clue === '.' ? '·' : clue);
          btn.addEventListener('click', () => {
            state.regions[r][c] = activeRegionBrush;
            render();
            validateAndCommit();
          });
          cellWrap.append(badge, btn);
        } else {
          const inp = node('input', {
            type: 'text', class: 'game-grid-value game-puzzle-cell-inp',
            maxlength: '2', autocomplete: 'off', spellcheck: 'false',
            'data-cell': `${r},${c}`,
            'aria-label': `(${r + 1},${c + 1}) [${regId}]`,
          });
          inp.value = clue === '.' ? '' : clue;
          inp.addEventListener('input', () => {
            const raw = inp.value.trim().toUpperCase().slice(-1);
            const ok = spec.game === 'tectonic' ? /^[1-9]$/.test(raw) : /^[1-9A-G]$/.test(raw);
            state.clues[r][c] = ok ? raw : '.';
            inp.value = ok ? raw : '';
            validateAndCommit();
          });
          inp.addEventListener('keydown', e => { if (moveGridFocus(grid, r, c, state.size, state.size, e.key)) e.preventDefault(); });
          cellWrap.append(badge, inp);
        }
        rowEl.append(cellWrap);
      }
      grid.append(rowEl);
    }
    scroll.append(grid);
    stage.append(controls);
    if (regionEditMode === 'region') stage.append(brushBar);
    stage.append(scroll);
  }

  function renderKakuroGridArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const sizes = Array.from({ length: Math.min(12, spec.maxRows) - spec.minRows + 1 }, (_, i) => spec.minRows + i);
    const resize = (nr, nc) => {
      state.rows = Number(nr); state.cols = Number(nc);
      state.cells = resizeGridCells(state.cells, state.rows, state.cols, '#');
      kakuroSel = { r: Math.min(kakuroSel.r, state.rows - 1), c: Math.min(kakuroSel.c, state.cols - 1) };
      render(); validateAndCommit();
    };
    controls.append(
      makeSelect(W.rows, sizes, state.rows, v => resize(v, state.cols), 'data-puzzle-rows'),
      makeSelect(W.cols, sizes, state.cols, v => resize(state.rows, v), 'data-puzzle-cols'),
    );

    const sr = Math.min(kakuroSel.r, state.rows - 1), sc = Math.min(kakuroSel.c, state.cols - 1);
    const curCell = state.cells[sr][sc];
    const curKind = curCell === '#' ? 'wall' : (typeof curCell === 'object' && curCell ? 'clue' : 'play');

    const inspector = node('div', { class: 'game-grid-toolbar game-puzzle-kakuro-bar' });
    inspector.append(node('span', { class: 'game-puzzle-palette-label' }, `${lang === 'zh' ? '当前格' : 'Cell'} (${sr + 1},${sc + 1}):`));
    for (const [k, lbl] of [
      ['wall', lang === 'zh' ? '黑格 #' : 'Wall #'],
      ['play', lang === 'zh' ? '空白格 ·' : 'Playable ·'],
      ['clue', lang === 'zh' ? '线索格 D\\A' : 'Clue D\\A'],
    ]) {
      const btn = node('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(curKind === k), 'data-kakuro-kind': k }, lbl);
      btn.addEventListener('click', () => {
        if (k === 'wall') state.cells[sr][sc] = '#';
        else if (k === 'play') state.cells[sr][sc] = '.';
        else state.cells[sr][sc] = typeof curCell === 'object' && curCell ? curCell : { down: 3, across: null };
        render(); validateAndCommit();
      });
      inspector.append(btn);
    }
    if (curKind === 'clue') {
      const mkSumInp = (field, label) => {
        const w = node('label', { class: 'game-puzzle-ctl' }, label);
        const inp = node('input', { type: 'text', inputmode: 'numeric', class: 'game-puzzle-single-inp', maxlength: '2', 'data-kakuro-sum': field });
        inp.value = curCell[field] == null ? '' : String(curCell[field]);
        inp.addEventListener('input', () => {
          const n = parseInt(inp.value.replace(/\D/g, ''), 10);
          curCell[field] = Number.isInteger(n) && n >= 1 && n <= 45 ? n : null;
          validateAndCommit();
        });
        w.append(inp);
        return w;
      };
      inspector.append(mkSumInp('down', lang === 'zh' ? '向下和 (D)' : 'Down (D)'), mkSumInp('across', lang === 'zh' ? '向右和 (A)' : 'Across (A)'));
    }

    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const grid = node('div', { class: 'game-grid game-puzzle-grid', role: 'grid' });
    for (let r = 0; r < state.rows; r++) {
      const rowEl = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < state.cols; c++) {
        const cell = state.cells[r][c];
        const cellWrap = node('div', { class: 'game-grid-cell' + (r === sr && c === sc ? ' is-selected' : ''), role: 'gridcell' });
        const label = cell === '#' ? '#' : (typeof cell === 'object' && cell ? `${cell.down ?? ''}↘${cell.across ?? ''}` : '·');
        const btn = node('button', {
          type: 'button',
          class: 'game-grid-value game-puzzle-cell-btn' + (cell === '#' ? ' is-wall' : (typeof cell === 'object' ? ' is-kakuro-clue' : '')),
          'data-cell': `${r},${c}`,
        }, label);
        btn.addEventListener('click', () => { kakuroSel = { r, c }; render(); });
        cellWrap.append(btn);
        rowEl.append(cellWrap);
      }
      grid.append(rowEl);
    }
    scroll.append(grid);
    stage.append(controls, inspector, scroll);
  }

  function renderHexGridArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const rowVals = Array.from({ length: spec.maxRows - spec.minRows + 1 }, (_, i) => spec.minRows + i);
    const colVals = Array.from({ length: spec.maxCols - spec.minCols + 1 }, (_, i) => spec.minCols + i);
    const resize = (nr, nc) => {
      state.rows = Number(nr); state.cols = Number(nc);
      state.cells = resizeGridCells(state.cells, state.rows, state.cols, 'A');
      render(); validateAndCommit();
    };
    controls.append(
      makeSelect(W.rows, rowVals, state.rows, v => resize(v, state.cols), 'data-puzzle-rows'),
      makeSelect(W.cols, colVals, state.cols, v => resize(state.rows, v), 'data-puzzle-cols'),
    );
    const hexWrap = node('div', { class: 'game-puzzle-hexgrid' });
    for (let r = 0; r < state.rows; r++) {
      const rowEl = node('div', { class: 'game-puzzle-hexgrid-row' + (r % 2 === 1 ? ' is-odd' : '') });
      for (let c = 0; c < state.cols; c++) {
        const inp = node('input', {
          type: 'text', class: 'game-puzzle-hexcell', maxlength: '1', autocomplete: 'off', spellcheck: 'false',
          'data-cell': `${r},${c}`, 'aria-label': `(${r + 1},${c + 1})`,
        });
        inp.value = state.cells[r][c] || '';
        inp.addEventListener('input', () => {
          const ch = inp.value.trim().toUpperCase().slice(-1);
          if (ch) { state.cells[r][c] = ch; inp.value = ch; validateAndCommit(); }
        });
        rowEl.append(inp);
      }
      hexWrap.append(rowEl);
    }
    stage.append(controls, hexWrap, makeOptWordsBox(false, true));
  }

  function renderChessboardArchetype() {
    const mode = String(getParams()?.mode || 'fen').toLowerCase();
    if (mode === 'uci' || mode === 'san') {
      const lbl = node('label', { class: 'game-puzzle-words-label' }, mode === 'uci' ? (lang === 'zh' ? 'UCI 着法（如 e2e4、e7e8q）' : 'UCI move (e.g. e2e4)') : (lang === 'zh' ? 'SAN 着法（如 Nf3、O-O）' : 'SAN move (e.g. Nf3, O-O)'));
      const inp = node('input', { type: 'text', class: 'game-grid-text', style: 'min-height:44px;resize:none', 'data-chess-move': '' });
      inp.value = state.moveText || '';
      inp.addEventListener('input', () => { state.moveText = inp.value; validateAndCommit(); });
      stage.append(lbl, inp);
      return;
    }
    const GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟', '': '·' };
    const palette = node('div', { class: 'game-puzzle-palette' });
    palette.append(node('span', { class: 'game-puzzle-palette-label' }, lang === 'zh' ? '棋子笔刷：' : 'Piece brush:'));
    for (const piece of ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p', '']) {
      const btn = node('button', {
        type: 'button', class: 'chip-btn game-puzzle-chess-piece',
        'aria-pressed': String(chessBrush === piece),
        'data-chess-brush': piece || 'empty',
        title: piece || (lang === 'zh' ? '清空格' : 'Erase'),
      }, piece ? `${GLYPH[piece]} ${piece}` : (lang === 'zh' ? '清空' : 'Erase'));
      btn.addEventListener('click', () => { chessBrush = piece; render(); });
      palette.append(btn);
    }

    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const board = node('div', { class: 'game-grid game-puzzle-chessboard', role: 'grid' });
    for (let r = 0; r < 8; r++) {
      const rowEl = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c] || '';
        const sq = `${'abcdefgh'[c]}${8 - r}`;
        const cellWrap = node('div', { class: 'game-grid-cell game-puzzle-chess-sq' + ((r + c) % 2 === 1 ? ' is-dark' : ''), role: 'gridcell' });
        const btn = node('button', {
          type: 'button', class: 'game-grid-value game-puzzle-chess-btn',
          'data-cell': `${r},${c}`, 'aria-label': `${sq} ${piece || 'empty'}`,
        }, piece ? GLYPH[piece] : '');
        btn.addEventListener('click', () => {
          state.board[r][c] = state.board[r][c] === chessBrush ? '' : chessBrush;
          render(); validateAndCommit();
        });
        cellWrap.append(btn);
        rowEl.append(cellWrap);
      }
      board.append(rowEl);
    }
    scroll.append(board);

    const meta = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const turnSel = makeSelect(lang === 'zh' ? '行棋方' : 'Turn', ['w', 'b'], state.turn, v => { state.turn = v; validateAndCommit(); }, 'data-chess-turn');
    turnSel.querySelectorAll('option').forEach(o => { o.textContent = o.value === 'w' ? (lang === 'zh' ? '白方 (w)' : 'White (w)') : (lang === 'zh' ? '黑方 (b)' : 'Black (b)'); });
    meta.append(turnSel);
    for (const flag of ['K', 'Q', 'k', 'q']) {
      const pressed = state.castling.includes(flag);
      const b = node('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(pressed), 'data-chess-castle': flag }, `O-O ${flag}`);
      b.addEventListener('click', () => {
        const cur = new Set(state.castling === '-' ? [] : [...state.castling]);
        if (cur.has(flag)) cur.delete(flag); else cur.add(flag);
        state.castling = ['K', 'Q', 'k', 'q'].filter(x => cur.has(x)).join('') || '-';
        render(); validateAndCommit();
      });
      meta.append(b);
    }
    stage.append(palette, scroll, meta);
  }

  function createSetCardSvg(card, compact = false) {
    const NS = 'http://www.w3.org/2000/svg';
    const desc = describeSetCardSvg(card);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${desc.viewBox.x} ${desc.viewBox.y} ${desc.viewBox.width} ${desc.viewBox.height}`);
    svg.setAttribute('width', compact ? '44' : '56');
    svg.setAttribute('height', compact ? '66' : '84');
    svg.setAttribute('class', 'game-puzzle-set-svg');
    svg.setAttribute('aria-label', lang === 'zh' ? desc.accessibility.labelZh : desc.accessibility.labelEn);
    const uidPrefix = `${uid}-set-${desc.code}-`;
    if (desc.defs && desc.defs.length) {
      const defsEl = document.createElementNS(NS, 'defs');
      for (const pat of desc.defs) {
        const pEl = document.createElementNS(NS, 'pattern');
        pEl.setAttribute('id', uidPrefix + pat.id);
        pEl.setAttribute('width', String(pat.width));
        pEl.setAttribute('height', String(pat.height));
        pEl.setAttribute('patternUnits', pat.patternUnits);
        pEl.setAttribute('patternTransform', pat.patternTransform);
        for (const ch of pat.children || []) {
          const lEl = document.createElementNS(NS, ch.tag);
          lEl.setAttribute('x1', String(ch.x1)); lEl.setAttribute('y1', String(ch.y1));
          lEl.setAttribute('x2', String(ch.x2)); lEl.setAttribute('y2', String(ch.y2));
          lEl.setAttribute('stroke', ch.stroke); lEl.setAttribute('stroke-width', String(ch.strokeWidth));
          pEl.append(lEl);
        }
        defsEl.append(pEl);
      }
      svg.append(defsEl);
    }
    const frame = document.createElementNS(NS, 'rect');
    frame.setAttribute('x', String(desc.frame.x)); frame.setAttribute('y', String(desc.frame.y));
    frame.setAttribute('width', String(desc.frame.width)); frame.setAttribute('height', String(desc.frame.height));
    frame.setAttribute('rx', String(desc.frame.rx)); frame.setAttribute('ry', String(desc.frame.ry));
    frame.setAttribute('fill', desc.frame.fill); frame.setAttribute('stroke', desc.frame.stroke);
    frame.setAttribute('stroke-width', String(desc.frame.strokeWidth));
    svg.append(frame);
    for (const sym of desc.symbols) {
      const sEl = document.createElementNS(NS, sym.tag);
      if (sym.tag === 'rect') {
        sEl.setAttribute('x', String(sym.x)); sEl.setAttribute('y', String(sym.y));
        sEl.setAttribute('width', String(sym.width)); sEl.setAttribute('height', String(sym.height));
        sEl.setAttribute('rx', String(sym.rx)); sEl.setAttribute('ry', String(sym.ry));
      } else if (sym.tag === 'polygon') {
        sEl.setAttribute('points', sym.points);
        if (sym.strokeLinejoin) sEl.setAttribute('stroke-linejoin', sym.strokeLinejoin);
      } else {
        sEl.setAttribute('d', sym.d);
        if (sym.strokeLinejoin) sEl.setAttribute('stroke-linejoin', sym.strokeLinejoin);
        if (sym.strokeLinecap) sEl.setAttribute('stroke-linecap', sym.strokeLinecap);
      }
      const fillVal = desc.palette.patternId ? `url(#${uidPrefix}${desc.palette.patternId})` : sym.fill;
      sEl.setAttribute('fill', fillVal);
      sEl.setAttribute('stroke', sym.stroke);
      sEl.setAttribute('stroke-width', String(sym.strokeWidth));
      svg.append(sEl);
    }
    return svg;
  }

  function renderSetCardsArchetype() {
    const ATTRS = [
      ['count', lang === 'zh' ? '数量' : 'Count', [['1', '1'], ['2', '2'], ['3', '3']]],
      ['color', lang === 'zh' ? '颜色' : 'Color', [['R', lang === 'zh' ? '红 R' : 'Red'], ['G', lang === 'zh' ? '绿 G' : 'Green'], ['P', lang === 'zh' ? '紫 P' : 'Purple']]],
      ['shape', lang === 'zh' ? '形状' : 'Shape', [['S', lang === 'zh' ? '波浪 S' : 'Squiggle'], ['D', lang === 'zh' ? '菱形 D' : 'Diamond'], ['O', lang === 'zh' ? '椭圆 O' : 'Oval']]],
      ['shading', lang === 'zh' ? '填充' : 'Shading', [['S', lang === 'zh' ? '实心 S' : 'Solid'], ['H', lang === 'zh' ? '条纹 H' : 'Striped'], ['E', lang === 'zh' ? '空心 E' : 'Empty']]],
    ];
    const builder = node('div', { class: 'game-puzzle-set-builder' });
    for (const [key, label, opts] of ATTRS) {
      const row = node('div', { class: 'game-puzzle-palette' });
      row.append(node('span', { class: 'game-puzzle-palette-label' }, label + '：'));
      for (const [v, txt] of opts) {
        const b = node('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(setDraft[key] === v), 'data-set-attr': `${key}-${v}` }, txt);
        b.addEventListener('click', () => { setDraft[key] = v; render(); });
        row.append(b);
      }
      builder.append(row);
    }
    const previewRow = node('div', { class: 'game-puzzle-palette', style: 'align-items:center;gap:10px' });
    previewRow.append(createSetCardSvg(setDraft, true));
    const addBtn = node('button', { type: 'button', class: 'chip-btn', 'data-set-add': '' },
      lang === 'zh' ? `添加牌 (${setDraft.count}${setDraft.color}${setDraft.shape}${setDraft.shading}) · 当前 ${state.cards.length}/20` : `Add Card (${setDraft.count}${setDraft.color}${setDraft.shape}${setDraft.shading}) · ${state.cards.length}/20`);
    addBtn.disabled = state.cards.length >= spec.maxCards;
    addBtn.addEventListener('click', () => {
      if (state.cards.length >= spec.maxCards) return;
      state.cards.push({ ...setDraft });
      render(); validateAndCommit();
    });
    previewRow.append(addBtn);
    builder.append(previewRow);

    const table = node('div', { class: 'game-puzzle-set-table' });
    state.cards.forEach((card, idx) => {
      const code = `${card.count}${card.color}${card.shape}${card.shading}`;
      const tile = node('div', { class: 'game-puzzle-set-card', 'data-set-color': card.color, 'data-set-shading': card.shading, 'data-set-card': String(idx) });
      tile.append(
        createSetCardSvg(card, false),
        node('span', { class: 'game-puzzle-set-code' }, code),
      );
      const rm = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': `${W.remove} ${code}`, 'data-set-remove': String(idx) }, '×');
      rm.disabled = state.cards.length <= spec.minCards;
      rm.addEventListener('click', () => { state.cards.splice(idx, 1); render(); validateAndCommit(); });
      tile.append(rm);
      table.append(tile);
    });
    stage.append(builder, table);
  }

  function renderCountHistoryArchetype() {
    const controls = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const lens = Array.from({ length: spec.maxLength - spec.minLength + 1 }, (_, i) => spec.minLength + i);
    controls.append(makeSelect(W.length, lens, state.length, v => {
      state.length = Number(v);
      state.rows = state.rows.map(r => ({ guess: (r.guess || '').padEnd(state.length, 'a').slice(0, state.length), count: Math.min(r.count, state.length) }));
      render(); validateAndCommit();
    }, 'data-puzzle-length'));
    const addBtn = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-add-row': '' }, W.addRow);
    addBtn.disabled = state.rows.length >= spec.maxRows;
    addBtn.addEventListener('click', () => {
      state.rows.push({ guess: 'a'.repeat(state.length), count: 0 });
      render(); validateAndCommit();
    });
    controls.append(addBtn);

    const rowsWrap = node('div', { class: 'game-puzzle-peg-rows' });
    state.rows.forEach((row, idx) => {
      const line = node('div', { class: 'game-puzzle-peg-row', 'data-jotto-row': String(idx) });
      const inp = node('input', { type: 'text', class: 'game-puzzle-word-inp', autocomplete: 'off', spellcheck: 'false', maxlength: String(state.length), 'data-jotto-guess': String(idx) });
      inp.value = row.guess;
      inp.addEventListener('input', () => { state.rows[idx].guess = inp.value.trim().toLowerCase(); validateAndCommit(); });
      line.append(
        inp,
        makeStepper(lang === 'zh' ? '公共字母' : 'Common', row.count, 0, state.length, v => { state.rows[idx].count = v; render(); validateAndCommit(); }, 'data-jotto-count'),
      );
      if (state.rows.length > 1) {
        const rm = node('button', { type: 'button', class: 'chip-btn', 'data-jotto-remove': String(idx) }, W.remove);
        rm.addEventListener('click', () => { state.rows.splice(idx, 1); render(); validateAndCommit(); });
        line.append(rm);
      }
      rowsWrap.append(line);
    });
    stage.append(controls, rowsWrap, makeOptWordsBox(false, false));
  }

  function renderEquationBuilderArchetype() {
    const uniq = countCryptarithmUniqueLetters(state);
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const opSel = makeSelect(lang === 'zh' ? '运算符' : 'Operator', spec.operators || ['+', '-'], state.operator, v => { state.operator = v; validateAndCommit(); }, 'data-puzzle-operator');
    const addTerm = node('button', { type: 'button', class: 'chip-btn', 'data-puzzle-add-term': '' }, lang === 'zh' ? '+ 添加项' : '+ Add term');
    addTerm.disabled = state.terms.length >= spec.maxTerms;
    addTerm.addEventListener('click', () => { state.terms.push('A'); render(); validateAndCommit(); });
    const badge = node('span', { class: 'game-puzzle-badge' + (uniq > spec.maxUniqueLetters ? ' is-error' : ''), 'data-puzzle-unique': String(uniq) },
      lang === 'zh' ? `不同字母：${uniq} / ${spec.maxUniqueLetters}` : `Unique letters: ${uniq} / ${spec.maxUniqueLetters}`);
    bar.append(opSel, addTerm, badge);

    const eqWrap = node('div', { class: 'game-puzzle-equation' });
    state.terms.forEach((term, idx) => {
      if (idx > 0) eqWrap.append(node('span', { class: 'game-puzzle-eq-sym' }, state.operator));
      const box = node('span', { class: 'game-puzzle-eq-term' });
      const inp = node('input', { type: 'text', class: 'game-puzzle-word-inp', autocomplete: 'off', spellcheck: 'false', maxlength: String(spec.maxWordLength), 'data-eq-term': String(idx) });
      inp.value = term;
      inp.addEventListener('input', () => {
        state.terms[idx] = inp.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
        inp.value = state.terms[idx];
        const u = countCryptarithmUniqueLetters(state);
        badge.textContent = lang === 'zh' ? `不同字母：${u} / ${spec.maxUniqueLetters}` : `Unique letters: ${u} / ${spec.maxUniqueLetters}`;
        badge.classList.toggle('is-error', u > spec.maxUniqueLetters);
        validateAndCommit();
      });
      box.append(inp);
      if (state.terms.length > spec.minTerms) {
        const rm = node('button', { type: 'button', class: 'game-puzzle-step-btn', 'aria-label': W.remove }, '×');
        rm.addEventListener('click', () => { state.terms.splice(idx, 1); render(); validateAndCommit(); });
        box.append(rm);
      }
      eqWrap.append(box);
    });
    eqWrap.append(node('span', { class: 'game-puzzle-eq-sym' }, '='));
    const resInp = node('input', { type: 'text', class: 'game-puzzle-word-inp is-result', autocomplete: 'off', spellcheck: 'false', maxlength: String(spec.maxWordLength), 'data-eq-result': '' });
    resInp.value = state.result;
    resInp.addEventListener('input', () => {
      state.result = resInp.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
      resInp.value = state.result;
      const u = countCryptarithmUniqueLetters(state);
      badge.textContent = lang === 'zh' ? `不同字母：${u} / ${spec.maxUniqueLetters}` : `Unique letters: ${u} / ${spec.maxUniqueLetters}`;
      badge.classList.toggle('is-error', u > spec.maxUniqueLetters);
      validateAndCommit();
    });
    eqWrap.append(resInp);
    stage.append(bar, eqWrap);
  }

  function renderHanoiPegsArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(makeStepper(lang === 'zh' ? '圆盘数' : 'Discs', state.discs, spec.minDiscs, spec.maxDiscs, v => { state.discs = v; render(); validateAndCommit(); }, 'data-hanoi-discs'));
    const mkPegRow = (label, field) => {
      const g = node('div', { class: 'game-puzzle-palette' });
      g.append(node('span', { class: 'game-puzzle-palette-label' }, label));
      for (const peg of spec.pegs) {
        const b = node('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(state[field] === peg), 'data-hanoi-peg': `${field}-${peg}` }, peg);
        b.addEventListener('click', () => {
          state[field] = peg;
          if (state.from === state.to) {
            state[field === 'from' ? 'to' : 'from'] = spec.pegs.find(p => p !== peg);
          }
          render(); validateAndCommit();
        });
        g.append(b);
      }
      return g;
    };
    bar.append(mkPegRow(lang === 'zh' ? '起始柱：' : 'From:', 'from'), mkPegRow(lang === 'zh' ? '目标柱：' : 'To:', 'to'));

    const viz = node('div', { class: 'game-puzzle-hanoi-viz', 'aria-hidden': 'true' });
    const showDiscs = Math.min(state.discs, 8);
    for (const peg of spec.pegs) {
      const col = node('div', { class: 'game-puzzle-hanoi-col' + (peg === state.from ? ' is-from' : (peg === state.to ? ' is-to' : '')) });
      const stack = node('div', { class: 'game-puzzle-hanoi-stack' });
      if (peg === state.from) {
        for (let i = 1; i <= showDiscs; i++) {
          const pct = Math.round(30 + (i / showDiscs) * 65);
          const d = node('div', { class: 'game-puzzle-hanoi-disc', style: `width:${pct}%` });
          stack.append(d);
        }
      }
      col.append(stack, node('div', { class: 'game-puzzle-hanoi-base' }, `${peg}${peg === state.from ? (lang === 'zh' ? ' (起)' : ' (Start)') : (peg === state.to ? (lang === 'zh' ? ' (终)' : ' (Goal)') : '')}`));
      viz.append(col);
    }
    stage.append(bar, viz);
  }

  function renderKakuroPadArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(
      makeStepper(lang === 'zh' ? '目标和' : 'Sum', state.sum, spec.minSum, spec.maxSum, v => { state.sum = v; render(); validateAndCommit(); }, 'data-kakuro-sum'),
      makeStepper(lang === 'zh' ? '格数' : 'Cells', state.len, spec.minLen, spec.maxLen, v => { state.len = v; render(); validateAndCommit(); }, 'data-kakuro-len'),
    );
    const pad = node('div', { class: 'game-puzzle-palette' });
    pad.append(node('span', { class: 'game-puzzle-palette-label' }, lang === 'zh' ? '点击排除数字（划线=已排除）：' : 'Toggle excluded digits:'));
    for (const d of spec.digits) {
      const isExcl = state.excluded.includes(d);
      const b = node('button', { type: 'button', class: 'chip-btn game-puzzle-digit-btn' + (isExcl ? ' is-excluded' : ''), 'aria-pressed': String(isExcl), 'data-kakuro-digit': String(d) }, String(d));
      b.addEventListener('click', () => {
        if (state.excluded.includes(d)) state.excluded = state.excluded.filter(x => x !== d);
        else state.excluded = [...state.excluded, d].sort((a, b2) => a - b2);
        render(); validateAndCommit();
      });
      pad.append(b);
    }
    stage.append(bar, pad);
  }

  function renderPatternSlotsArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(makeStepper(W.length, state.cells.length, spec.minLength, spec.maxLength, v => {
      while (state.cells.length < v) state.cells.push('');
      if (state.cells.length > v) state.cells.length = v;
      render(); validateAndCommit();
    }, 'data-pendu-len'));
    const slots = node('div', { class: 'game-puzzle-tile-row' });
    state.cells.forEach((ch, idx) => {
      const inp = node('input', {
        type: 'text', class: 'game-puzzle-box-inp', maxlength: '1', autocomplete: 'off', spellcheck: 'false',
        placeholder: '·', 'data-pendu-slot': String(idx), 'aria-label': `#${idx + 1}`,
      });
      inp.value = ch ? ch.toUpperCase() : '';
      inp.addEventListener('input', () => {
        const v = inp.value.trim().toLowerCase().slice(-1);
        state.cells[idx] = v === '.' || v === '_' || v === '-' ? '' : v;
        inp.value = state.cells[idx].toUpperCase();
        validateAndCommit();
        if (state.cells[idx] && idx + 1 < state.cells.length) stage.querySelector(`[data-pendu-slot="${idx + 1}"]`)?.focus();
      });
      slots.append(inp);
    });
    stage.append(bar, slots);
  }

  function renderLetterRackArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const rackInp = node('input', {
      type: 'text', class: 'game-puzzle-word-inp', autocomplete: 'off', spellcheck: 'false',
      maxlength: String(spec.maxTiles), placeholder: spec.allowWildcards ? 'aeirst?' : 'aeiourst',
      'data-rack-input': '',
    });
    rackInp.value = state.tiles.join('');
    rackInp.addEventListener('input', () => {
      state.tiles = [...rackInp.value.toLowerCase().replace(/\s+/g, '')].slice(0, spec.maxTiles);
      renderRackTiles();
      validateAndCommit();
    });
    bar.append(node('label', { class: 'game-puzzle-ctl' }, lang === 'zh' ? '字母架' : 'Letter rack', rackInp));
    if (spec.allowWildcards) {
      const addWild = node('button', { type: 'button', class: 'chip-btn', 'data-rack-wild': '' }, lang === 'zh' ? '+ 加 ? 百搭' : '+ ? Wildcard');
      addWild.addEventListener('click', () => {
        if (state.tiles.length < spec.maxTiles && state.tiles.filter(t => t === '?').length < (spec.maxWildcards || 2)) {
          state.tiles.push('?');
          rackInp.value = state.tiles.join('');
          renderRackTiles(); validateAndCommit();
        }
      });
      bar.append(addWild);
    }
    const tilesRow = node('div', { class: 'game-puzzle-rack-tiles' });
    const renderRackTiles = () => {
      tilesRow.replaceChildren();
      state.tiles.forEach((t, i) => {
        const tile = node('button', { type: 'button', class: 'game-puzzle-rack-tile' + (t === '?' ? ' is-wild' : ''), title: lang === 'zh' ? '点击移除此字母' : 'Click to remove', 'data-rack-tile': String(i) }, t.toUpperCase());
        tile.addEventListener('click', () => {
          state.tiles.splice(i, 1);
          rackInp.value = state.tiles.join('');
          renderRackTiles(); validateAndCommit();
        });
        tilesRow.append(tile);
      });
    };
    renderRackTiles();
    stage.append(bar, tilesRow);

    if (spec.supportsLengths) {
      const lenInp = node('input', { type: 'text', class: 'game-puzzle-word-inp', placeholder: '4,5', 'data-rack-lengths': '' });
      lenInp.value = (state.lengths || []).join(',');
      lenInp.addEventListener('input', () => {
        state.lengths = lenInp.value.split(/[\s,;]+/).map(x => parseInt(x, 10)).filter(n => Number.isInteger(n) && n >= 2 && n <= 15);
        validateAndCommit();
      });
      stage.append(node('label', { class: 'game-puzzle-ctl', style: 'margin-top:8px' }, lang === 'zh' ? '限定词长（可选，逗号分隔如 4,5）' : 'Target word lengths (optional, e.g. 4,5)', lenInp));
    }
    if (spec.supportsWords) stage.append(makeOptWordsBox(false, false));
  }

  function renderCardPickerArchetype() {
    const SUITS = spec.suits || ['S', 'H', 'D', 'C'];
    const SYMS = spec.suitSymbols || { S: '♠', H: '♥', D: '♦', C: '♣' };
    const RANKS = spec.ranks || ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const matrix = node('div', { class: 'game-puzzle-card-matrix' });
    for (const s of SUITS) {
      const row = node('div', { class: 'game-puzzle-card-row', 'data-suit': s });
      for (const r of RANKS) {
        const active = !state.query && state.suit === s && state.rank === r;
        const btn = node('button', {
          type: 'button',
          class: 'game-puzzle-card-btn' + (s === 'H' || s === 'D' ? ' is-red' : ''),
          'aria-pressed': String(active),
          'data-card-pick': `${r}${s}`,
        }, `${r}${SYMS[s]}`);
        btn.addEventListener('click', () => {
          state.rank = r; state.suit = s; state.query = '';
          render(); validateAndCommit();
        });
        row.append(btn);
      }
      matrix.append(row);
    }
    const qInp = node('input', { type: 'text', class: 'game-puzzle-word-inp', placeholder: 'Lahire / Dame de Coeur / Q♥', 'data-card-query': '' });
    qInp.value = state.query || '';
    qInp.addEventListener('input', () => {
      state.query = qInp.value.trim();
      if (state.query) { state.rank = ''; state.suit = ''; }
      validateAndCommit();
    });
    stage.append(matrix, node('label', { class: 'game-puzzle-ctl', style: 'margin-top:8px' }, lang === 'zh' ? '或输入牌名/人物名查询（如 Lahire、Dame de Pique）' : 'Or search by card / figure name (e.g. Lahire)', qInp));
  }

  function renderLockpadArchetype() {
    const info = inspectAndroidPattern(state.path || []);
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(node('span', { class: 'game-puzzle-badge', 'data-lockpad-seq': '' },
      (lang === 'zh' ? '当前路径：' : 'Path: ') + ((state.path || []).join(' → ') || '—')));
    const backBtn = node('button', { type: 'button', class: 'chip-btn', 'data-lockpad-back': '' }, lang === 'zh' ? '退一步' : 'Undo');
    backBtn.disabled = !(state.path && state.path.length > 1);
    backBtn.addEventListener('click', () => { state.path = state.path.slice(0, -1); render(); validateAndCommit(); });
    const resetBtn = node('button', { type: 'button', class: 'chip-btn', 'data-lockpad-reset': '' }, lang === 'zh' ? '重置点阵' : 'Reset');
    resetBtn.addEventListener('click', () => { state.path = [1]; render(); validateAndCommit(); });
    bar.append(backBtn, resetBtn);
    const grid = node('div', { class: 'game-grid game-puzzle-grid', role: 'grid', style: '--game-size:3;max-width:210px' });
    for (let r = 0; r < 3; r++) {
      const row = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < 3; c++) {
        const dot = r * 3 + c + 1;
        const order = (state.path || []).indexOf(dot);
        const btn = node('button', {
          type: 'button', class: 'game-grid-value game-puzzle-cell-btn' + (order >= 0 ? ' on' : ''),
          'aria-pressed': String(order >= 0), 'data-lockpad-dot': String(dot),
        }, order >= 0 ? `${dot} (#${order + 1})` : String(dot));
        btn.addEventListener('click', () => {
          try {
            const res = stepAndroidPattern(state, dot, { autoMidpoint: true });
            state = res && res.state ? res.state : res;
            render();
            validateAndCommit();
          } catch (err) {
            notify(W.invalid + puzzleError(err, lang), true);
          }
        });
        row.append(node('div', { class: 'game-grid-cell', role: 'gridcell' }, btn));
      }
      grid.append(row);
    }
    stage.append(bar, grid);
    if ((info.skippedMidpoints && info.skippedMidpoints.length) || (info.midpointViolations && info.midpointViolations.length)) {
      stage.append(node('p', { class: 'game-grid-hint' }, lang === 'zh' ? '提示：跨格连线须经过中间节点（点击时自动补入）。' : 'Tip: jumping across a midpoint auto-inserts the skipped dot.'));
    }
  }

  function renderCountdownArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const tInp = node('input', { type: 'text', inputmode: 'numeric', class: 'game-puzzle-single-inp', style: 'width:96px', 'data-countdown-target': '' });
    tInp.value = String(state.target ?? 0);
    tInp.addEventListener('input', () => { const n = Number(tInp.value.trim()); if (Number.isFinite(n)) { state.target = Math.trunc(n); validateAndCommit(); } });
    bar.append(node('label', { class: 'game-puzzle-ctl' }, lang === 'zh' ? '目标数：' : 'Target: ', tInp));
    const slots = node('div', { class: 'game-puzzle-palette' });
    (state.tiles || []).forEach((val, idx) => {
      const inp = node('input', { type: 'text', inputmode: 'numeric', class: 'game-puzzle-single-inp', style: 'width:58px', 'data-countdown-tile': String(idx) });
      inp.value = String(val);
      inp.addEventListener('input', () => { const n = Number(inp.value.trim()); if (Number.isInteger(n) && n >= 0) { state.tiles[idx] = n; validateAndCommit(); } });
      const rm = node('button', { type: 'button', class: 'game-puzzle-step-btn', disabled: state.tiles.length <= spec.minTiles }, '×');
      rm.addEventListener('click', () => { state.tiles.splice(idx, 1); render(); validateAndCommit(); });
      slots.append(node('span', { class: 'game-puzzle-eq-term' }, inp, rm));
    });
    const pal = node('div', { class: 'game-puzzle-palette' });
    pal.append(node('span', { class: 'game-puzzle-palette-label' }, lang === 'zh' ? '快捷牌库：' : 'Quick add:'));
    for (const v of spec.tilePalette || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 25, 50, 75, 100]) {
      const b = node('button', { type: 'button', class: 'chip-btn', disabled: (state.tiles || []).length >= spec.maxTiles, 'data-countdown-pick': String(v) }, String(v));
      b.addEventListener('click', () => { if (state.tiles.length < spec.maxTiles) { state.tiles.push(v); render(); validateAndCommit(); } });
      pal.append(b);
    }
    stage.append(bar, slots, pal);
  }

  function renderHolecalcArchetype() {
    const renderSide = (sideKey, title) => {
      const wrap = node('div', { class: 'game-puzzle-palette' });
      wrap.append(node('span', { class: 'game-puzzle-palette-label' }, title));
      (state[sideKey] || []).forEach((tok, idx) => {
        const inp = node('input', { type: 'text', class: 'game-puzzle-single-inp', style: 'width:50px', 'data-holecalc-tok': `${sideKey}-${idx}` });
        inp.value = tok.value;
        inp.addEventListener('input', () => {
          const v = inp.value.trim();
          const finalVal = v || '?';
          const kind = finalVal === '?' ? 'hole' : /^[+\-*/]$/.test(finalVal) ? 'op' : /^[()]$/.test(finalVal) ? 'paren' : 'number';
          state[sideKey][idx] = { kind, value: finalVal };
          validateAndCommit();
        });
        const rm = node('button', { type: 'button', class: 'game-puzzle-step-btn', disabled: state[sideKey].length <= 1 }, '×');
        rm.addEventListener('click', () => { state[sideKey].splice(idx, 1); render(); validateAndCommit(); });
        wrap.append(node('span', { class: 'game-puzzle-eq-term' }, inp, rm));
      });
      for (const [lbl, kind, val] of [['+?', 'hole', '?'], ['+数', 'number', '1'], ['+运算', 'op', '+']]) {
        const b = node('button', { type: 'button', class: 'chip-btn' }, lbl);
        b.addEventListener('click', () => { state[sideKey].push({ kind, value: val }); render(); validateAndCommit(); });
        wrap.append(b);
      }
      return wrap;
    };
    stage.append(renderSide('lhs', lang === 'zh' ? '左式：' : 'LHS:'), renderSide('rhs', lang === 'zh' ? '右式：' : 'RHS:'));
  }

  function renderMagicGridArchetype() {
    const info = inspectMagicSquare(state);
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(makeSelect(lang === 'zh' ? '阶数 N×N' : 'Order N×N', [3, 4, 5, 6, 7], state.size, v => {
      const n = Number(v); state.size = n; state.cells = generateCanonicalMagicSquare(n); render(); validateAndCommit();
    }, 'data-magic-size'));
    const fillBtn = node('button', { type: 'button', class: 'chip-btn', 'data-magic-gen': '' }, lang === 'zh' ? '生成标准幻方' : 'Canonical fill');
    fillBtn.addEventListener('click', () => { state.cells = generateCanonicalMagicSquare(state.size); render(); validateAndCommit(); });
    bar.append(fillBtn, node('span', { class: 'game-puzzle-badge' }, `${lang === 'zh' ? '幻和' : 'Magic sum'}: ${info.magicConstant}`));
    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const grid = node('div', { class: 'game-grid game-puzzle-grid', role: 'grid' });
    for (let r = 0; r < state.size; r++) {
      const row = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < state.size; c++) {
        const inp = node('input', { type: 'text', inputmode: 'numeric', class: 'game-grid-value game-puzzle-cell-inp', maxlength: '4', 'data-cell': `${r},${c}` });
        inp.value = state.cells[r][c] == null ? '' : String(state.cells[r][c]);
        inp.addEventListener('input', () => {
          const n = parseInt(inp.value.trim(), 10);
          state.cells[r][c] = Number.isInteger(n) ? n : null;
          validateAndCommit();
        });
        row.append(node('div', { class: 'game-grid-cell', role: 'gridcell' }, inp));
      }
      grid.append(row);
    }
    scroll.append(grid);
    stage.append(bar, scroll);
  }

  function renderBiologyArchetype() {
    const mode = state.mode || 'life';
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    bar.append(makeSelect(lang === 'zh' ? '生物模式' : 'Mode', spec.modes || ['life', 'codon', 'translate', 'reverse'], mode, v => {
      state.mode = v; render(); validateAndCommit();
    }, 'data-bio-mode'));
    if (mode === 'life') {
      bar.append(makeStepper(lang === 'zh' ? '步数' : 'Steps', state.steps ?? 1, 0, 100, v => { state.steps = v; render(); validateAndCommit(); }, 'data-bio-steps'));
      const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
      const grid = node('div', { class: 'game-grid game-puzzle-grid', role: 'grid' });
      for (let r = 0; r < state.rows; r++) {
        const row = node('div', { class: 'game-grid-row', role: 'row' });
        for (let c = 0; c < state.cols; c++) {
          const alive = state.cells[r][c] === 1 || state.cells[r][c] === '#' || state.cells[r][c] === '1';
          const btn = node('button', { type: 'button', class: 'game-grid-value game-puzzle-cell-btn' + (alive ? ' on' : ''), 'aria-pressed': String(alive), 'data-cell': `${r},${c}` }, alive ? '■' : '·');
          btn.addEventListener('click', () => { state = toggleBiologyLifeCell(state, r, c); render(); validateAndCommit(); });
          row.append(node('div', { class: 'game-grid-cell', role: 'gridcell' }, btn));
        }
        grid.append(row);
      }
      scroll.append(grid);
      stage.append(bar, scroll);
    } else {
      const inp = node('input', { type: 'text', class: 'game-puzzle-word-inp', 'data-bio-seq': '', placeholder: 'AUGGCCUUU / MAF' });
      inp.value = state.sequence || '';
      inp.addEventListener('input', () => { state.sequence = inp.value.trim().toUpperCase(); validateAndCommit(); });
      stage.append(bar, node('label', { class: 'game-puzzle-ctl' }, lang === 'zh' ? '序列：' : 'Sequence: ', inp));
    }
  }

  let mazeBrush = '#';
  function renderMazeArchetype() {
    const bar = node('div', { class: 'game-grid-toolbar game-puzzle-subbar' });
    const sizes = [3, 4, 5, 6, 7, 8, 10];
    const resize = (nr, nc) => {
      state.rows = nr; state.cols = nc;
      state.cells = resizeGridCells(state.cells, nr, nc, '.');
      state.start = { row: Math.min(state.start.row, nr - 1), col: Math.min(state.start.col, nc - 1) };
      state.end = { row: Math.min(state.end.row, nr - 1), col: Math.min(state.end.col, nc - 1) };
      if (state.start.row === state.end.row && state.start.col === state.end.col) {
        state.end = { row: nr - 1, col: nc - 1 };
        if (state.start.row === state.end.row && state.start.col === state.end.col) {
          state.start = { row: 0, col: 0 };
        }
      }
      state.cells[state.start.row][state.start.col] = '.';
      state.cells[state.end.row][state.end.col] = '.';
      render(); validateAndCommit();
    };
    bar.append(
      makeSelect(W.rows, sizes, state.rows, v => resize(Number(v), state.cols), 'data-maze-rows'),
      makeSelect(W.cols, sizes, state.cols, v => resize(state.rows, Number(v)), 'data-maze-cols'),
    );
    for (const [b, lbl] of [['#', lang === 'zh' ? '墙/路' : 'Wall/Path'], ['S', lang === 'zh' ? '起点 S' : 'Start S'], ['E', lang === 'zh' ? '终点 E' : 'End E']]) {
      const btn = node('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(mazeBrush === b), 'data-maze-brush': b }, lbl);
      btn.addEventListener('click', () => { mazeBrush = b; render(); });
      bar.append(btn);
    }
    const scroll = node('div', { class: 'game-grid-scroll', tabindex: '0' });
    const grid = node('div', { class: 'game-grid game-puzzle-grid', role: 'grid' });
    for (let r = 0; r < state.rows; r++) {
      const row = node('div', { class: 'game-grid-row', role: 'row' });
      for (let c = 0; c < state.cols; c++) {
        const isS = state.start?.row === r && state.start?.col === c;
        const isE = state.end?.row === r && state.end?.col === c;
        const val = isS ? 'S' : isE ? 'E' : state.cells[r][c];
        const btn = node('button', { type: 'button', class: 'game-grid-value game-puzzle-cell-btn' + (val === '#' ? ' is-wall' : (isS || isE ? ' on' : '')), 'data-cell': `${r},${c}` }, val === '.' ? '·' : val);
        btn.addEventListener('click', () => {
          if (mazeBrush === 'S') {
            if (state.end && state.end.row === r && state.end.col === c) return;
            state.start = { row: r, col: c };
            state.cells[r][c] = '.';
          } else if (mazeBrush === 'E') {
            if (state.start && state.start.row === r && state.start.col === c) return;
            state.end = { row: r, col: c };
            state.cells[r][c] = '.';
          } else {
            if (isS || isE) return;
            try { state = toggleMazeCell(state, r, c); } catch { return; }
          }
          render(); validateAndCommit();
        });
        row.append(node('div', { class: 'game-grid-cell', role: 'gridcell' }, btn));
      }
      grid.append(row);
    }
    scroll.append(grid);
    stage.append(bar, scroll);
  }

  function renderTarotPickerArchetype() {
    const grid = node('div', { class: 'game-puzzle-palette', style: 'flex-wrap:wrap;gap:6px' });
    for (const card of TAROT_MAJOR_ARCANA) {
      const active = state.arcana === 'major' && state.index === card.index;
      const b = node('button', {
        type: 'button', class: 'chip-btn', 'aria-pressed': String(active), 'data-tarot-idx': String(card.index),
        style: `border-color:${card.palette.accent}`,
      }, `${card.roman} ${lang === 'zh' ? card.nameZh : card.name}`);
      b.addEventListener('click', () => { state.arcana = 'major'; state.index = card.index; render(); validateAndCommit(); });
      grid.append(b);
    }
    stage.append(grid);
  }

  function renderPlayingCardMatrixArchetype() {
    const matrix = node('div', { class: 'game-puzzle-card-matrix' });
    for (const s of PLAYING_CARD_SUITS) {
      const row = node('div', { class: 'game-puzzle-card-row' });
      for (const r of PLAYING_CARD_RANKS) {
        const active = state.suit === s && state.rank === r;
        const b = node('button', {
          type: 'button', class: 'chip-btn game-puzzle-card-btn' + (s === 'H' || s === 'D' ? ' is-red' : ''),
          'aria-pressed': String(active), 'data-playing-card': `${r}${s}`,
        }, `${r}${PLAYING_CARD_SUIT_SYMBOLS[s]}`);
        b.addEventListener('click', () => { state.suit = s; state.rank = r; render(); validateAndCommit(); });
        row.append(b);
      }
      matrix.append(row);
    }
    stage.append(matrix);
  }

  function render() {
    stage.replaceChildren();
    if (spec.archetype === 'grid' || spec.archetype === 'grid-wordlist') renderGridArchetype();
    else if (spec.archetype === 'tile-feedback') renderTileFeedbackArchetype();
    else if (spec.archetype === 'peg-history') renderPegHistoryArchetype();
    else if (spec.archetype === 'honeycomb-7') renderHoneycombArchetype();
    else if (spec.archetype === 'letterbox-square') renderLetterboxArchetype();
    else if (spec.archetype === 'region-grid') renderRegionGridArchetype();
    else if (spec.archetype === 'kakuro-grid') renderKakuroGridArchetype();
    else if (spec.archetype === 'hex-grid-wordlist') renderHexGridArchetype();
    else if (spec.archetype === 'chessboard') renderChessboardArchetype();
    else if (spec.archetype === 'set-cards') renderSetCardsArchetype();
    else if (spec.archetype === 'count-history') renderCountHistoryArchetype();
    else if (spec.archetype === 'equation-builder') renderEquationBuilderArchetype();
    else if (spec.archetype === 'hanoi-pegs') renderHanoiPegsArchetype();
    else if (spec.archetype === 'kakuro-pad') renderKakuroPadArchetype();
    else if (spec.archetype === 'pattern-slots') renderPatternSlotsArchetype();
    else if (spec.archetype === 'letter-rack') renderLetterRackArchetype();
    else if (spec.archetype === 'card-picker') renderCardPickerArchetype();
    else if (spec.archetype === 'lockpad-3x3') renderLockpadArchetype();
    else if (spec.archetype === 'number-tiles-target') renderCountdownArchetype();
    else if (spec.archetype === 'expression-slots') renderHolecalcArchetype();
    else if (spec.archetype === 'magic-grid') renderMagicGridArchetype();
    else if (spec.archetype === 'life-grid-or-sequence') renderBiologyArchetype();
    else if (spec.archetype === 'maze-grid') renderMazeArchetype();
    else if (spec.archetype === 'tarot-picker') renderTarotPickerArchetype();
    else if (spec.archetype === 'playing-card-matrix') renderPlayingCardMatrixArchetype();
  }

  function importText(text, { silent = false } = {}) {
    if (disposed) return false;
    try {
      const p = getParams();
      state = parseText(spec, text, { params: p, center: p?.center });
      carrierError = null;
      render();
      const serialized = validateAndCommit({ write: !silent, silent: true });
      if (!silent) notify(W.imported, false);
      return serialized !== null;
    } catch (err) {
      carrierError = err;
      if (!silent) notify(W.importError + puzzleError(err, lang), true);
      return false;
    }
  }

  function clear({ silent = false } = {}) {
    const opts = {};
    if (spec.archetype === 'grid' || spec.archetype === 'grid-wordlist') { opts.rows = state.rows; opts.cols = state.cols; }
    if (spec.archetype === 'tile-feedback' || spec.archetype === 'peg-history') { opts.length = state.length; }
    if (spec.game === 'mastermind') { opts.alphabet = state.alphabet; }
    if (spec.game === 'motus') { opts.firstLetter = state.firstLetter || 'c'; }
    state = createBlankState(spec, opts);
    carrierError = null;
    render();
    validateAndCommit({ write: !silent, silent: true });
    if (!silent) notify(W.cleared, false);
  }

  function syncParams() {
    if (disposed) return;
    if (spec.game === 'fillapix' || spec.game === 'chess') {
      render();
      validateAndCommit({ write: false });
    }
  }

  function syncCarrier() {
    if (disposed || writing) return;
    if (isFieldCarrier) {
      const fSnap = fieldSnapText();
      if (fSnap === lastFieldSnap) return;
      lastFieldSnap = fSnap;
      if (fSnap) importText(fSnap, { silent: true });
      else carrierError = null;
      return;
    }
    const text = readCarrierText();
    if (text === lastCarrier) return;
    lastCarrier = text;
    if (text.trim()) importText(text, { silent: true });
    else carrierError = null;
  }

  function prepare() {
    syncCarrier();
    if (carrierError) {
      const msg = puzzleError(carrierError, lang);
      notify(W.invalid + msg, true);
      throw Object.assign(new Error(msg), { code: carrierError?.code });
    }
    try {
      syncEditorParams();
      const inv = buildInvocation(op, state, getParams());
      writeCarrier(inv.text);
      return inv;
    } catch (err) {
      const msg = puzzleError(err, lang);
      notify(W.invalid + msg, true);
      throw Object.assign(new Error(msg), { code: err?.code });
    }
  }

  exampleBtn.addEventListener('click', () => {
    state = exampleState(spec, exampleIdx % 2);
    exampleIdx++;
    render();
    validateAndCommit();
  });
  clearBtn.addEventListener('click', () => clear());
  importBtn.addEventListener('click', () => importText(sourceArea.value));
  exportBtn.addEventListener('click', () => {
    try {
      const text = serializeText(spec, state, getParams());
      sourceArea.value = text;
      notify(W.ready, false);
    } catch (err) {
      notify(W.invalid + puzzleError(err, lang), true);
    }
  });
  root.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      onRun();
    }
  });

  if (legacyFieldsBox) {
    legacyFieldsBox.hidden = true;
    legacyFieldsBox.classList.add('game-grid-legacy');
    legacyFieldsBox.setAttribute('aria-hidden', 'true');
  }

  const initialText = readCarrierText();
  if (initialText.trim()) {
    if (!importText(initialText, { silent: true })) {
      render();
      validateAndCommit({ write: false });
    }
  } else {
    render();
    validateAndCommit({ write: false });
  }

  container.append(root);
  const editor = {
    element: root,
    spec,
    kind: 'game-puzzle',
    getState: () => structuredClone(state),
    importText,
    clear,
    syncParams,
    sync: syncCarrier,
    prepare,
    dispose() {
      disposed = true;
      statusStop?.();
      if (container.__gameInputEditor === editor) delete container.__gameInputEditor;
      if (legacyFieldsBox) {
        legacyFieldsBox.hidden = false;
        legacyFieldsBox.classList.remove('game-grid-legacy');
        legacyFieldsBox.removeAttribute('aria-hidden');
      }
      root.remove();
    },
  };
  container.__gameInputEditor = editor;
  return editor;
}
