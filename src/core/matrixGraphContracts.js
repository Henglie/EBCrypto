// Pure-JS interactive visual editor contracts for matrix, Boolean/K-Map, graph, and structured-tuple operations.
// Zero DOM, UI, registry, search, network, or solver dependencies.

export const MATRIX_GRAPH_TEXT_LIMIT = 16384;

export const MATRIX_GRAPH_ARCHETYPES = Object.freeze([
  'matrix-grid',
  'kmap-truth',
  'graph-editor',
  'structured-tuple',
]);

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const isRecord = o => !!o && typeof o === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(o));
const dense = a => Array.isArray(a) && Array.from({ length: a.length }, (_, i) => own(a, i)).every(Boolean);
const RESERVED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

const exactKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  const actual = Object.keys(o);
  return actual.length === keys.length && actual.every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

const allowedKeys = (o, keys) => {
  if (!isRecord(o)) return false;
  return Object.keys(o).every(k => !RESERVED_KEYS.has(k) && keys.includes(k));
};

const MATRIX_MOD_OPS = Object.freeze(['mul', 'add', 'sub', 'det', 'inv', 'rref', 'transpose', 'pow']);
const MATRIX_MOD_BINARY = new Set(['mul', 'add', 'sub']);
const MATRIX_MOD_SQUARE = new Set(['det', 'inv', 'pow']);
const MATRIX_MOD_DOMAINS = Object.freeze(['mod', 'int', 'gf2']);

const D2_MATRIX_MODES = Object.freeze([
  'add', 'sub', 'mul', 'div', 'scalar', 'power', 'transpose', 'trace',
  'det', 'inverse', 'rank', 'adjugate', 'cofactors', 'minors', 'nullspace',
  'echelon', 'lu', 'gramschmidt', 'norm', 'dot', 'cross', 'kronecker',
  'tensor', 'directsum', 'permanent', 'charpoly', 'passage',
]);
const D2_MATRIX_BINARY = new Set([
  'add', 'sub', 'mul', 'div', 'dot', 'cross', 'kronecker', 'tensor', 'directsum', 'passage',
]);
const D2_MATRIX_SQUARE = new Set([
  'power', 'trace', 'det', 'inverse', 'adjugate', 'cofactors', 'minors',
  'lu', 'permanent', 'charpoly', 'passage',
]);

const EIGEN_MODES = Object.freeze(['values', 'vectors', 'espaces', 'spectral', 'diagonalize']);
const CMAT_MODES = Object.freeze(['conj', 'adjoint']);
const QUAT_MODES = Object.freeze(['norm', 'conj', 'inverse', 'normalize', 'add', 'mul']);
const QUAT_BINARY = new Set(['add', 'mul']);
const D2_BOOL_MODES = Object.freeze(['truth', 'minterms', 'maxterms', 'dual', 'karnaugh', 'simplify', 'eval']);
const D4_BOOL_MODES = Object.freeze(['eval', 'truth', 'dual']);
const D2_GRAPH_MODES = Object.freeze(['grid', 'pyramid']);
const GRAPH_ALGO_MODES = Object.freeze(['dijkstra', 'floyd', 'mst', 'topo', 'components']);
const PLOT_MODES = Object.freeze(['points', 'function']);
const SHAPE_DIMS = Object.freeze(['both', '2d', '3d']);
const SPIRAL_DIRS = Object.freeze(['cw', 'ccw']);
const KMAP_STATES = Object.freeze(['0', '1', 'X']);

export const SHAPE_CATALOG_SUMMARY = Object.freeze([
  Object.freeze({ n: 3, dim2: 'triangle', dim3: 'triedre' }),
  Object.freeze({ n: 4, dim2: 'quadrilatere', dim3: 'tetraedre' }),
  Object.freeze({ n: 5, dim2: 'pentagone', dim3: 'pentaedre' }),
  Object.freeze({ n: 6, dim2: 'hexagone', dim3: 'hexaedre' }),
  Object.freeze({ n: 7, dim2: 'heptagone', dim3: 'heptaedre' }),
  Object.freeze({ n: 8, dim2: 'octogone', dim3: 'octaedre' }),
  Object.freeze({ n: 9, dim2: 'enneagone', dim3: 'enneaedre' }),
  Object.freeze({ n: 10, dim2: 'decagone', dim3: 'decaedre' }),
  Object.freeze({ n: 12, dim2: 'dodecagone', dim3: 'dodecaedre' }),
  Object.freeze({ n: 20, dim2: 'icosagone', dim3: 'icosaedre' }),
]);

export const MATRIX_GRAPH_SPECS = Object.freeze({
  'matrix-mod': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'matrix-mod',
    opId: 'matrixModCalc',
    archetype: 'matrix-grid',
    serialization: 'matrix-mod-slots',
    cellType: 'bigint',
    minRows: 1,
    maxRows: 32,
    minCols: 1,
    maxCols: 32,
    defaultRows: 2,
    defaultCols: 2,
    supportsSecondMatrix: true,
    usesSlots: true,
    modeParameter: 'op',
    domainParameter: 'domain',
    modulusParameter: 'modulus',
    exponentParameter: 'exponent',
  }),
  'math-matrix': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'math-matrix',
    opId: 'dcode-extras-2026-10/math-matrix',
    archetype: 'matrix-grid',
    serialization: 'rational-matrix-lines',
    cellType: 'rational',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    supportsSecondMatrix: false,
    matrixParameter: 'm',
    modeParameter: 'mode',
  }),
  'd2-matrix': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd2-matrix',
    opId: 'dcode-extras-2026-10/d2-matrix',
    archetype: 'matrix-grid',
    serialization: 'rational-matrix-slots',
    cellType: 'rational',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    supportsSecondMatrix: true,
    usesSlots: true,
    modeParameter: 'mode',
    scalarParameter: 'scalar',
    powerParameter: 'power',
  }),
  'd2-eigen': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd2-eigen',
    opId: 'dcode-extras-2026-10/d2-eigen',
    archetype: 'matrix-grid',
    serialization: 'rational-square-lines',
    cellType: 'rational',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    squareOnly: true,
    supportsSecondMatrix: false,
    matrixParameter: 'm',
    modeParameter: 'mode',
  }),
  'e2-cmatconj': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-cmatconj',
    opId: 'dcode-extras-2026-10/e2-cmatconj',
    archetype: 'matrix-grid',
    serialization: 'complex-matrix-lines',
    cellType: 'complex',
    minRows: 1,
    maxRows: 16,
    minCols: 1,
    maxCols: 16,
    defaultRows: 2,
    defaultCols: 2,
    supportsSecondMatrix: false,
    modeParameter: 'mode',
  }),
  'e2-hermite': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-hermite',
    opId: 'dcode-extras-2026-10/e2-hermite',
    archetype: 'matrix-grid',
    serialization: 'bigint-matrix-lines',
    cellType: 'bigint',
    minRows: 1,
    maxRows: 16,
    minCols: 1,
    maxCols: 16,
    defaultRows: 2,
    defaultCols: 3,
    supportsSecondMatrix: false,
  }),
  'e2-schur': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-schur',
    opId: 'dcode-extras-2026-10/e2-schur',
    archetype: 'matrix-grid',
    serialization: 'real-square-lines',
    cellType: 'real',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    squareOnly: true,
    supportsSecondMatrix: false,
    tolParameter: 'tol',
  }),
  'e2-trigonal': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-trigonal',
    opId: 'dcode-extras-2026-10/e2-trigonal',
    archetype: 'matrix-grid',
    serialization: 'real-square-lines',
    cellType: 'real',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    squareOnly: true,
    supportsSecondMatrix: false,
  }),
  'e2-matrixexp': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-matrixexp',
    opId: 'dcode-extras-2026-10/e2-matrixexp',
    archetype: 'matrix-grid',
    serialization: 'real-square-lines',
    cellType: 'real',
    minRows: 1,
    maxRows: 12,
    minCols: 1,
    maxCols: 12,
    defaultRows: 2,
    defaultCols: 2,
    squareOnly: true,
    supportsSecondMatrix: false,
    tParameter: 't',
    termsParameter: 'terms',
  }),
  'spiral-matrix': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'spiral-matrix',
    opId: 'spiralMatrix',
    archetype: 'matrix-grid',
    serialization: 'char-matrix-lines',
    cellType: 'char',
    minRows: 1,
    maxRows: 32,
    minCols: 1,
    maxCols: 32,
    defaultRows: 3,
    defaultCols: 3,
    supportsSecondMatrix: false,
    supportsDirections: Object.freeze(['decode', 'encode']),
    dirParameter: 'dir',
    colsParameter: 'cols',
  }),
  'd2-boolean': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd2-boolean',
    opId: 'dcode-extras-2026-10/d2-boolean',
    archetype: 'kmap-truth',
    serialization: 'boolean-expr-d2',
    minVars: 2,
    maxVars: 4,
    defaultVars: 3,
    supportsDontCare: true,
    modeParameter: 'mode',
    exprParameter: 'expr',
    assignParameter: 'assign',
  }),
  'd4-boolean': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd4-boolean',
    opId: 'dcode-extras-2026-10/d4-boolean',
    archetype: 'kmap-truth',
    serialization: 'boolean-expr-d4',
    minVars: 2,
    maxVars: 4,
    defaultVars: 3,
    supportsDontCare: true,
    modeParameter: 'mode',
    envParameter: 'env',
  }),
  'd4-kmap': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd4-kmap',
    opId: 'dcode-extras-2026-10/d4-kmap',
    archetype: 'kmap-truth',
    serialization: 'kmap-boolean-expr',
    minVars: 2,
    maxVars: 4,
    defaultVars: 3,
    supportsDontCare: true,
  }),
  'd2-graph': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd2-graph',
    opId: 'dcode-extras-2026-10/d2-graph',
    archetype: 'graph-editor',
    serialization: 'grid-or-pyramid',
    minRows: 2,
    maxRows: 30,
    minCols: 2,
    maxCols: 30,
    maxPyramidHeight: 30,
    modeParameter: 'mode',
    gridParameter: 'grid',
    triangleParameter: 'triangle',
  }),
  'e2-graphalgo': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-graphalgo',
    opId: 'dcode-extras-2026-10/e2-graphalgo',
    archetype: 'graph-editor',
    serialization: 'weighted-edge-list',
    minNodes: 2,
    maxNodes: 64,
    maxEdges: 512,
    modeParameter: 'mode',
    sourceParameter: 'source',
    targetParameter: 'target',
  }),
  'e2-quaternion': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-quaternion',
    opId: 'dcode-extras-2026-10/e2-quaternion',
    archetype: 'structured-tuple',
    serialization: 'quaternion-slots',
    usesSlots: true,
    modeParameter: 'mode',
  }),
  'd2-plot': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'd2-plot',
    opId: 'dcode-extras-2026-10/d2-plot',
    archetype: 'structured-tuple',
    serialization: 'plot-points-or-fn',
    minPoints: 1,
    maxPoints: 2000,
    modeParameter: 'mode',
    pointsParameter: 'points',
    exprParameter: 'expr',
    aParameter: 'a',
    bParameter: 'b',
    nParameter: 'n',
  }),
  'e2-shapes': Object.freeze({
    version: 1,
    kind: 'matrix-graph',
    tool: 'e2-shapes',
    opId: 'dcode-extras-2026-10/e2-shapes',
    archetype: 'structured-tuple',
    serialization: 'shape-descriptor',
    minCount: 1,
    maxCount: 1000000,
    dimParameter: 'dim',
  }),
});

export const MATRIX_GRAPH_TOOL_IDS = Object.freeze(Object.keys(MATRIX_GRAPH_SPECS));

export const MATRIX_GRAPH_OP_MAP = Object.freeze(
  Object.fromEntries(MATRIX_GRAPH_TOOL_IDS.map(k => [k, MATRIX_GRAPH_SPECS[k].opId])),
);

export const MATRIX_GRAPH_OP_IDS = Object.freeze(
  MATRIX_GRAPH_TOOL_IDS.map(k => MATRIX_GRAPH_SPECS[k].opId),
);

export const MATRIX_GRAPH_BY_OP_ID = Object.freeze(
  Object.fromEntries(MATRIX_GRAPH_TOOL_IDS.map(k => [MATRIX_GRAPH_SPECS[k].opId, MATRIX_GRAPH_SPECS[k]])),
);

function resolveSpec(specOrId) {
  if (typeof specOrId === 'string') {
    const byTool = own(MATRIX_GRAPH_SPECS, specOrId) ? MATRIX_GRAPH_SPECS[specOrId] : null;
    const byOp = !byTool && own(MATRIX_GRAPH_BY_OP_ID, specOrId) ? MATRIX_GRAPH_BY_OP_ID[specOrId] : null;
    const spec = byTool || byOp;
    if (!spec) fail('MG_TOOL', 'Unsupported matrix/graph contract tool: ' + specOrId);
    return structuredClone(spec);
  }
  if (isRecord(specOrId) && typeof specOrId.id === 'string' && own(MATRIX_GRAPH_BY_OP_ID, specOrId.id)) {
    return structuredClone(MATRIX_GRAPH_BY_OP_ID[specOrId.id]);
  }
  if (!isRecord(specOrId) || !own(MATRIX_GRAPH_SPECS, specOrId.tool)) {
    fail('MG_SCHEMA', 'Invalid matrix/graph specification');
  }
  const expected = MATRIX_GRAPH_SPECS[specOrId.tool];
  if (
    specOrId.version !== 1
    || specOrId.kind !== 'matrix-graph'
    || specOrId.archetype !== expected.archetype
    || specOrId.serialization !== expected.serialization
    || specOrId.opId !== expected.opId
  ) {
    fail('MG_SCHEMA', 'Matrix/graph specification mismatch for ' + specOrId.tool);
  }
  return structuredClone(expected);
}

export function getMatrixGraphSpec(opOrId) {
  if (typeof opOrId === 'string') {
    if (own(MATRIX_GRAPH_SPECS, opOrId)) return structuredClone(MATRIX_GRAPH_SPECS[opOrId]);
    if (own(MATRIX_GRAPH_BY_OP_ID, opOrId)) return structuredClone(MATRIX_GRAPH_BY_OP_ID[opOrId]);
    return null;
  }
  if (isRecord(opOrId) && typeof opOrId.id === 'string' && own(MATRIX_GRAPH_BY_OP_ID, opOrId.id)) {
    return structuredClone(MATRIX_GRAPH_BY_OP_ID[opOrId.id]);
  }
  return null;
}

export function matrixGraphDeclaration(op) {
  const raw = op?.inputEditor;
  if (raw === undefined) return null;
  if (!isRecord(raw) || raw.version !== 1 || raw.kind !== 'matrix-graph' || typeof raw.tool !== 'string' || !own(MATRIX_GRAPH_SPECS, raw.tool)) {
    fail('MG_SCHEMA', 'Invalid matrix-graph inputEditor declaration');
  }
  const canonical = MATRIX_GRAPH_SPECS[raw.tool];
  const keys = Object.keys(canonical);
  if (!allowedKeys(raw, keys) || raw.archetype !== canonical.archetype || raw.serialization !== canonical.serialization) {
    fail('MG_SCHEMA', 'Matrix-graph declaration does not match canonical contract for ' + raw.tool);
  }
  if (typeof op?.id === 'string' && op.id !== canonical.opId) {
    fail('MG_SCHEMA', `Declaration tool "${raw.tool}" belongs to ${canonical.opId}, not ${op.id}`);
  }
  for (const k of keys) {
    if (own(raw, k) && JSON.stringify(raw[k]) !== JSON.stringify(canonical[k])) {
      fail('MG_SCHEMA', `Invalid declaration field "${k}" for ${raw.tool}`);
    }
  }
  const paramFields = [
    'modeParameter', 'domainParameter', 'modulusParameter', 'exponentParameter',
    'matrixParameter', 'scalarParameter', 'powerParameter', 'tolParameter',
    'tParameter', 'termsParameter', 'dirParameter', 'colsParameter',
    'exprParameter', 'assignParameter', 'envParameter', 'gridParameter',
    'triangleParameter', 'sourceParameter', 'targetParameter', 'pointsParameter',
    'aParameter', 'bParameter', 'nParameter', 'dimParameter',
  ];
  for (const field of paramFields) {
    if (canonical[field]) {
      const p = op.params?.find(item => item.key === canonical[field]);
      if (!p || p.sensitive) {
        fail('MG_PARAMETER', `Missing or invalid public parameter "${canonical[field]}"`);
      }
    }
  }
  return structuredClone(canonical);
}

function extractParams(optionsOrParams) {
  if (!isRecord(optionsOrParams)) return {};
  if (isRecord(optionsOrParams.params)) return optionsOrParams.params;
  return optionsOrParams;
}

function normalizeDoc(text) {
  if (typeof text !== 'string' || !text.trim()) fail('MG_EMPTY', 'Input text is empty');
  const source = text.replace(/\r\n?/g, '\n').trim();
  if (source.length > MATRIX_GRAPH_TEXT_LIMIT) fail('MG_LIMIT', 'Input text exceeds 16 KiB limit');
  return source;
}

// ---------- Scalar / Cell Validators & Parsers ----------

function parseBigIntCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/_/g, '');
  if (!s) fail('MG_CELL', `${label} cannot be empty`);
  if (/^[+-]?0x[0-9a-f]+$/i.test(s)) {
    const neg = s.startsWith('-');
    const body = s.replace(/^[+-]?0x/i, '');
    return (neg ? -BigInt('0x' + body) : BigInt('0x' + body)).toString();
  }
  if (/^[+-]?\d+$/.test(s)) return BigInt(s).toString();
  fail('MG_CELL', `${label} must be an integer: "${s}"`);
}

function parseRationalCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/−/g, '-');
  if (!s) fail('MG_CELL', `${label} cannot be empty`);
  let m = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (m) {
    const den = BigInt(m[2]);
    if (den === 0n) fail('MG_CELL', `${label} has zero denominator`);
    const num = BigInt(m[1]);
    return den < 0n ? `${-num}/${-den}` : (den === 1n ? num.toString() : `${num}/${den}`);
  }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return s;
  fail('MG_CELL', `${label} must be an integer, decimal, or fraction a/b: "${s}"`);
}

function parseRealCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/−/g, '-');
  if (!s) fail('MG_CELL', `${label} cannot be empty`);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
    fail('MG_CELL', `${label} must be a finite real number: "${s}"`);
  }
  const v = Number(s);
  if (!Number.isFinite(v)) fail('MG_CELL', `${label} is not a finite number: "${s}"`);
  return s;
}

function parseComplexCell(raw, label) {
  const s = String(raw ?? '').trim().replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) fail('MG_CELL', `${label} cannot be empty`);
  if (s === 'i' || s === '+i') return 'i';
  if (s === '-i') return '-i';
  if (/^[+-]?(?:\d+(?:\.\d+)?)$/.test(s)) {
    if (!Number.isFinite(Number(s))) fail('MG_CELL', `${label} is not finite`);
    return s;
  }
  if (/^[+-]?(?:\d+(?:\.\d+)?)i$/.test(s)) {
    const im = Number(s.slice(0, -1));
    if (!Number.isFinite(im)) fail('MG_CELL', `${label} is not finite`);
    return s;
  }
  const m = s.match(/^([+-]?\d+(?:\.\d+)?)([+-])(\d+(?:\.\d+)?)?i$/);
  if (m) {
    const re = Number(m[1]);
    const im = m[3] ? Number(m[3]) : 1;
    if (!Number.isFinite(re) || !Number.isFinite(im)) fail('MG_CELL', `${label} is not finite`);
    return `${m[1]}${m[2]}${m[3] || ''}i`;
  }
  fail('MG_CELL', `${label} must be a complex number like 1+2i, -3i, or 4: "${s}"`);
}

function parseCharCell(raw, label) {
  if (typeof raw !== 'string') fail('MG_CELL', `${label} must be a single character string`);
  if (/[\r\n]/.test(raw)) fail('MG_CELL', `${label} cannot contain line breaks`);
  const chars = [...raw];
  if (chars.length === 0) return ' ';
  if (chars.length > 1) fail('MG_CELL', `${label} must be a single character`);
  return chars[0];
}

function validateCellForType(cellType, raw, label) {
  if (cellType === 'bigint') return parseBigIntCell(raw, label);
  if (cellType === 'rational') return parseRationalCell(raw, label);
  if (cellType === 'real') return parseRealCell(raw, label);
  if (cellType === 'complex') return parseComplexCell(raw, label);
  if (cellType === 'char') return parseCharCell(raw, label);
  fail('MG_SCHEMA', 'Unknown cellType: ' + cellType);
}

function defaultZeroForType(cellType) {
  return cellType === 'char' ? ' ' : '0';
}

function validateMatrixBlock(spec, cells, label) {
  if (!dense(cells) || cells.length < spec.minRows || cells.length > spec.maxRows) {
    fail('MG_SIZE', `${label} row count must be in ${spec.minRows}..${spec.maxRows}`);
  }
  const cols = dense(cells[0]) ? cells[0].length : 0;
  if (cols < spec.minCols || cols > spec.maxCols) {
    fail('MG_SIZE', `${label} column count must be in ${spec.minCols}..${spec.maxCols}`);
  }
  if (spec.squareOnly && cells.length !== cols) {
    fail('MG_SHAPE', `${label} must be square (${cells.length}x${cols})`);
  }
  const out = [];
  for (let r = 0; r < cells.length; r++) {
    if (!dense(cells[r]) || cells[r].length !== cols) {
      fail('MG_SHAPE', `${label} row ${r + 1} must contain exactly ${cols} columns`);
    }
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push(validateCellForType(spec.cellType, cells[r][c], `${label}[${r + 1},${c + 1}]`));
    }
    out.push(row);
  }
  return out;
}

function serializeMatrixRows(cells, cellType) {
  if (cellType === 'char') return cells.map(row => row.join('')).join('\n');
  return cells.map(row => row.join(' ')).join('\n');
}

function parseMatrixTextBlock(spec, rawText) {
  const source = normalizeDoc(rawText);
  if (spec.cellType === 'char') {
    const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n');
    while (rawLines.length && rawLines[rawLines.length - 1] === '') rawLines.pop();
    if (!rawLines.length) fail('MG_EMPTY', 'Character grid is empty');
    const width = Math.max(...rawLines.map(line => [...line].length));
    if (width < spec.minCols || width > spec.maxCols || rawLines.length > spec.maxRows) {
      fail('MG_SIZE', `Character grid dimensions exceed ${spec.maxRows}x${spec.maxCols}`);
    }
    const cells = rawLines.map(line => {
      const arr = [...line];
      while (arr.length < width) arr.push(' ');
      return arr;
    });
    return validateMatrixBlock(spec, cells, 'Matrix');
  }

  let body = source;
  // Support [[1,2],[3,4]] bracket syntax as well as CSV / TSV / semicolon / whitespace-separated lines
  if (body.startsWith('[[') && body.endsWith(']]')) {
    body = body.slice(2, -2).replace(/\]\s*,\s*\[/g, '\n');
  } else if (body.startsWith('[') && body.endsWith(']')) {
    body = body.slice(1, -1);
  }
  const lines = body.split(/\n|;/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) fail('MG_EMPTY', 'Matrix contains no rows');
  const rawCells = lines.map(line => {
    const cleaned = line.replace(/^\[/, '').replace(/\]$/, '').trim();
    if (!cleaned) fail('MG_SHAPE', 'Matrix row cannot be empty');
    return cleaned.split(/[\s,\t]+/).filter(Boolean);
  });
  return validateMatrixBlock(spec, rawCells, 'Matrix');
}

// ---------- Model 2: Gray-Code Karnaugh Map & Truth Table ----------

export function grayCode(n) {
  if (!Number.isInteger(n) || n < 0) fail('MG_SIZE', 'Gray code index must be a non-negative integer');
  return n ^ (n >> 1);
}

export function kmapLayout(varCount, customVars) {
  if (!Number.isInteger(varCount) || varCount < 2 || varCount > 4) {
    fail('MG_SIZE', 'Karnaugh map supports 2 to 4 variables');
  }
  const defaultNames = ['A', 'B', 'C', 'D'].slice(0, varCount);
  const vars = customVars ? [...customVars] : defaultNames;
  if (!dense(vars) || vars.length !== varCount || new Set(vars).size !== varCount || vars.some(v => typeof v !== 'string' || !/^[A-Z]$/.test(v))) {
    fail('MG_KMAP', 'Karnaugh map variable names must be distinct single uppercase letters A..Z');
  }
  const rowBitCount = varCount === 4 ? 2 : 1;
  const colBitCount = varCount - rowBitCount;
  const rowVars = vars.slice(0, rowBitCount);
  const colVars = vars.slice(rowBitCount);
  const rows = 1 << rowBitCount;
  const cols = 1 << colBitCount;
  const rowCodes = Array.from({ length: rows }, (_, r) => grayCode(r).toString(2).padStart(rowBitCount, '0'));
  const colCodes = Array.from({ length: cols }, (_, c) => grayCode(c).toString(2).padStart(colBitCount, '0'));
  const mintermAt = (r, c) => (grayCode(r) << colBitCount) | grayCode(c);
  const coordsOf = (m) => {
    const rb = m >> colBitCount;
    const cb = m & ((1 << colBitCount) - 1);
    const r = rowCodes.findIndex(code => parseInt(code, 2) === rb);
    const c = colCodes.findIndex(code => parseInt(code, 2) === cb);
    return [r, c];
  };
  return { varCount, vars, rowVars, colVars, rows, cols, rowCodes, colCodes, mintermAt, coordsOf };
}

function parseSimpleBoolExpr(src) {
  const normalized = String(src ?? '')
    .replace(/\bAND\b/gi, '&')
    .replace(/\bOR\b/gi, '|')
    .replace(/\bNOT\b/gi, '!')
    .replace(/\bXOR\b/gi, '^')
    .replace(/[∧·]/g, '&')
    .replace(/[∨+]/g, '|')
    .replace(/[¬~]/g, '!')
    .replace(/[⊕]/g, '^')
    .replace(/&&/g, '&')
    .replace(/\|\|/g, '|')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!normalized) fail('MG_EMPTY', 'Boolean expression cannot be empty');
  if (normalized.length > 500) fail('MG_LIMIT', 'Boolean expression exceeds 500 characters');
  const rawToks = normalized.match(/[A-Z]|[01]|[&|!^()]/g);
  if (!rawToks || rawToks.join('') !== normalized) {
    fail('MG_TOKEN', 'Boolean expression contains unsupported tokens (use single letters A-Z and & | ! ^ ( ) 0 1)');
  }
  const toks = [];
  const endsOp = t => /^[A-Z01]$/.test(t) || t === ')';
  const startsOp = t => /^[A-Z01]$/.test(t) || t === '(' || t === '!';
  for (const t of rawToks) {
    if (toks.length && endsOp(toks[toks.length - 1]) && startsOp(t)) toks.push('&');
    toks.push(t);
  }
  const vars = [...new Set(toks.filter(t => /^[A-Z]$/.test(t)))].sort();
  const prec = { '!': 4, '&': 3, '^': 2, '|': 1 };
  const rpn = [];
  const stack = [];
  for (const t of toks) {
    if (/^[A-Z01]$/.test(t)) rpn.push(t);
    else if (t === '(') stack.push(t);
    else if (t === ')') {
      while (stack.length && stack[stack.length - 1] !== '(') rpn.push(stack.pop());
      if (!stack.length) fail('MG_TOKEN', 'Unbalanced parentheses in Boolean expression');
      stack.pop();
    } else if (t === '!') {
      stack.push(t);
    } else {
      while (stack.length && stack[stack.length - 1] !== '(' && prec[stack[stack.length - 1]] >= prec[t]) {
        rpn.push(stack.pop());
      }
      stack.push(t);
    }
  }
  while (stack.length) {
    const op = stack.pop();
    if (op === '(') fail('MG_TOKEN', 'Unbalanced parentheses in Boolean expression');
    rpn.push(op);
  }
  const evalWith = (env) => {
    const st = [];
    for (const t of rpn) {
      if (t === '0' || t === '1') st.push(Number(t));
      else if (/^[A-Z]$/.test(t)) st.push(env[t] ? 1 : 0);
      else if (t === '!') {
        if (!st.length) fail('MG_TOKEN', 'Missing operand for !');
        st.push(st.pop() ? 0 : 1);
      } else {
        if (st.length < 2) fail('MG_TOKEN', `Missing operand for ${t}`);
        const b = st.pop();
        const a = st.pop();
        st.push(t === '&' ? (a & b) : t === '|' ? (a | b) : (a ^ b));
      }
    }
    if (st.length !== 1) fail('MG_TOKEN', 'Malformed Boolean expression');
    return st[0] ? 1 : 0;
  };
  // Smoke-check syntax immediately with all-zero assignment
  evalWith(Object.fromEntries(vars.map(v => [v, 0])));
  return { vars, evalWith, normalized };
}

function qmMinimizeWithDontCares(ones, dontCares, vars) {
  const n = vars.length;
  const allOn = [...new Set([...ones, ...dontCares])].sort((a, b) => a - b);
  if (ones.length === 0) {
    // Preserve all variable symbols so downstream expression parsers keep exact variable arity
    return `(${vars[0]} & !${vars[0]})` + (vars.length > 1 ? ' & ' + vars.slice(1).join(' & ') : '');
  }
  if (allOn.length === (1 << n)) {
    return vars.map(v => `(${v} | !${v})`).join(' & ');
  }

  let cubes = allOn.map(m => m.toString(2).padStart(n, '0'));
  const primes = new Set();
  while (cubes.length) {
    const used = new Array(cubes.length).fill(false);
    const next = new Set();
    for (let i = 0; i < cubes.length; i++) {
      for (let j = i + 1; j < cubes.length; j++) {
        let diff = -1;
        let ok = true;
        for (let k = 0; k < n; k++) {
          if (cubes[i][k] !== cubes[j][k]) {
            if (diff >= 0) { ok = false; break; }
            diff = k;
          }
        }
        if (ok && diff >= 0) {
          used[i] = true;
          used[j] = true;
          next.add(cubes[i].slice(0, diff) + '-' + cubes[i].slice(diff + 1));
        }
      }
    }
    for (let i = 0; i < cubes.length; i++) if (!used[i]) primes.add(cubes[i]);
    cubes = [...next];
  }

  const covers = (cube, m) => {
    const bits = m.toString(2).padStart(n, '0');
    for (let k = 0; k < n; k++) if (cube[k] !== '-' && cube[k] !== bits[k]) return false;
    return true;
  };
  const primeList = [...primes].filter(p => ones.some(m => covers(p, m)));
  const uncovered = new Set(ones);
  const chosen = [];

  // Essential prime implicants first
  for (const m of [...uncovered]) {
    const hits = primeList.filter(p => covers(p, m));
    if (hits.length === 1 && !chosen.includes(hits[0])) {
      chosen.push(hits[0]);
      for (const m2 of ones) if (covers(hits[0], m2)) uncovered.delete(m2);
    }
  }
  // Exact small branch-and-bound / greedy cover for remaining minterms (<= 16 minterms for 4 vars)
  while (uncovered.size > 0) {
    let best = null;
    let bestScore = -1;
    let bestLits = Infinity;
    for (const p of primeList) {
      if (chosen.includes(p)) continue;
      let score = 0;
      for (const m of uncovered) if (covers(p, m)) score++;
      const lits = [...p].filter(c => c !== '-').length;
      if (score > bestScore || (score === bestScore && lits < bestLits)) {
        best = p;
        bestScore = score;
        bestLits = lits;
      }
    }
    if (!best || bestScore === 0) break;
    chosen.push(best);
    for (const m of [...uncovered]) if (covers(best, m)) uncovered.delete(m);
  }

  const termToExpr = (cube) => {
    const lits = [];
    for (let k = 0; k < n; k++) {
      if (cube[k] === '1') lits.push(vars[k]);
      else if (cube[k] === '0') lits.push('!' + vars[k]);
    }
    if (!lits.length) return `(${vars[0]} | !${vars[0]})`;
    return lits.length === 1 ? lits[0] : '(' + lits.join(' & ') + ')';
  };
  return chosen.map(termToExpr).join(' | ');
}

export function kmapToTruthTable(state) {
  const layout = kmapLayout(state.vars.length, state.vars);
  const total = 1 << layout.varCount;
  const rows = [];
  for (let m = 0; m < total; m++) {
    const [r, c] = layout.coordsOf(m);
    const bits = m.toString(2).padStart(layout.varCount, '0');
    const assignment = {};
    for (let i = 0; i < layout.varCount; i++) assignment[layout.vars[i]] = Number(bits[i]);
    rows.push({ index: m, bits, assignment, output: state.cells[r][c] });
  }
  return rows;
}

export function kmapMinimize(state) {
  const layout = kmapLayout(state.vars.length, state.vars);
  const ones = [];
  const dontCares = [];
  for (let r = 0; r < layout.rows; r++) {
    for (let c = 0; c < layout.cols; c++) {
      const m = layout.mintermAt(r, c);
      if (state.cells[r][c] === '1') ones.push(m);
      else if (state.cells[r][c] === 'X') dontCares.push(m);
    }
  }
  ones.sort((a, b) => a - b);
  dontCares.sort((a, b) => a - b);
  const minimizedExpr = qmMinimizeWithDontCares(ones, dontCares, layout.vars);
  const parsedMin = parseSimpleBoolExpr(minimizedExpr);
  const total = 1 << layout.varCount;
  const coveredMinterms = [];
  for (let m = 0; m < total; m++) {
    const env = {};
    for (let i = 0; i < layout.varCount; i++) env[layout.vars[i]] = (m >> (layout.varCount - 1 - i)) & 1;
    if (parsedMin.evalWith(env)) coveredMinterms.push(m);
  }
  return {
    vars: [...layout.vars],
    ones,
    dontCares,
    coveredMinterms,
    expression: minimizedExpr,
  };
}

export function kmapToBooleanExpr(state, { minimized = false } = {}) {
  const result = kmapMinimize(state);
  if (minimized) return result.expression;
  const { vars, coveredMinterms } = result;
  const n = vars.length;
  if (coveredMinterms.length === 0) {
    return `(${vars[0]}&!${vars[0]})` + (n > 1 ? '&' + vars.slice(1).join('&') : '');
  }
  if (coveredMinterms.length === (1 << n)) {
    return vars.map(v => `(${v}|!${v})`).join('&');
  }
  const termFor = (m) => {
    const lits = [];
    for (let i = 0; i < n; i++) {
      const bit = (m >> (n - 1 - i)) & 1;
      lits.push(bit ? vars[i] : '!' + vars[i]);
    }
    return '(' + lits.join('&') + ')';
  };
  return coveredMinterms.map(termFor).join('|');
}

export function createKmapState(specOrId, varCount = 3, customVars) {
  const spec = resolveSpec(specOrId);
  if (spec.archetype !== 'kmap-truth') fail('MG_TOOL', 'Tool does not use the Karnaugh map model');
  const layout = kmapLayout(varCount, customVars);
  const cells = Array.from({ length: layout.rows }, () => Array(layout.cols).fill('0'));
  const assignment = Object.fromEntries(layout.vars.map(v => [v, 0]));
  return {
    version: 1,
    tool: spec.tool,
    vars: [...layout.vars],
    cells,
    assignment,
  };
}

export function truthTableToKmap(specOrId, vars, outputs, assignment) {
  const spec = resolveSpec(specOrId);
  if (spec.archetype !== 'kmap-truth') fail('MG_TOOL', 'Tool does not use the Karnaugh map model');
  if (!dense(vars)) fail('MG_KMAP', 'vars must be an array');
  const layout = kmapLayout(vars.length, vars);
  const expected = 1 << layout.varCount;
  if (!dense(outputs) || outputs.length !== expected) {
    fail('MG_SHAPE', `Truth table for ${layout.varCount} variables requires exactly ${expected} outputs`);
  }
  const cells = Array.from({ length: layout.rows }, () => Array(layout.cols).fill('0'));
  for (let m = 0; m < expected; m++) {
    const val = String(outputs[m]).toUpperCase();
    if (!KMAP_STATES.includes(val)) fail('MG_CELL', `Truth table row ${m} output must be 0, 1, or X`);
    const [r, c] = layout.coordsOf(m);
    cells[r][c] = val;
  }
  const env = isRecord(assignment)
    ? Object.fromEntries(layout.vars.map(v => [v, assignment[v] ? 1 : 0]))
    : Object.fromEntries(layout.vars.map(v => [v, 0]));
  return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, vars: [...layout.vars], cells, assignment: env });
}

export function booleanExprToKmap(specOrId, expr, assignment = {}) {
  const spec = resolveSpec(specOrId);
  if (spec.archetype !== 'kmap-truth') fail('MG_TOOL', 'Tool does not use the Karnaugh map model');
  const parsed = parseSimpleBoolExpr(expr);
  if (parsed.vars.length < spec.minVars || parsed.vars.length > spec.maxVars) {
    fail('MG_SIZE', `K-Map visual editor requires ${spec.minVars}..${spec.maxVars} variables (found ${parsed.vars.length})`);
  }
  const layout = kmapLayout(parsed.vars.length, parsed.vars);
  const cells = Array.from({ length: layout.rows }, () => Array(layout.cols).fill('0'));
  for (let m = 0; m < (1 << layout.varCount); m++) {
    const env = {};
    for (let i = 0; i < layout.varCount; i++) env[layout.vars[i]] = (m >> (layout.varCount - 1 - i)) & 1;
    const [r, c] = layout.coordsOf(m);
    cells[r][c] = parsed.evalWith(env) ? '1' : '0';
  }
  const assignObj = Object.fromEntries(layout.vars.map(v => [v, assignment[v] ? 1 : 0]));
  return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, vars: [...layout.vars], cells, assignment: assignObj });
}

function parseAssignmentString(raw) {
  const out = {};
  const src = String(raw ?? '').trim();
  if (!src) return out;
  for (const part of src.split(/[,;]+/).map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^([A-Za-z])\s*=\s*([01])$/);
    if (!m) fail('MG_PARAMETER', `Invalid variable assignment "${part}" (expected A=1,B=0)`);
    out[m[1].toUpperCase()] = Number(m[2]);
  }
  return out;
}

function formatAssignmentString(vars, assignment) {
  return vars.map(v => `${v}=${assignment[v] ? 1 : 0}`).join(',');
}

// ---------- Model 4: Quaternion Helpers ----------

export function parseQuaternionText(src) {
  let s = String(src ?? '').replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) fail('MG_EMPTY', 'Quaternion cannot be empty');
  if (!/^[+-]/.test(s)) s = '+' + s;
  const parts = s.match(/[+-][^+-]+/g);
  if (!parts || parts.join('') !== s) fail('MG_TOKEN', `Invalid quaternion syntax: "${src}"`);
  const q = { a: 0, b: 0, c: 0, d: 0 };
  for (const part of parts) {
    const sign = part[0] === '-' ? -1 : 1;
    const body = part.slice(1);
    const unit = body[body.length - 1];
    let coeff = body;
    if ('ijk'.includes(unit)) coeff = body.slice(0, -1) || '1';
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(coeff)) fail('MG_TOKEN', `Invalid quaternion coefficient: "${part}"`);
    const v = Number(coeff);
    if (!Number.isFinite(v)) fail('MG_TOKEN', `Non-finite quaternion coefficient: "${part}"`);
    if (unit === 'i') q.b += sign * v;
    else if (unit === 'j') q.c += sign * v;
    else if (unit === 'k') q.d += sign * v;
    else q.a += sign * v;
  }
  return q;
}

export function formatQuaternion(q) {
  const parts = [];
  const push = (val, unit) => {
    const v = Math.abs(val) < 1e-12 ? 0 : val;
    if (v === 0) return;
    const sign = v < 0 ? '-' : (parts.length ? '+' : '');
    const mag = Math.abs(v);
    const numStr = Number(mag.toFixed(10)).toString();
    if (!unit) parts.push(`${sign}${numStr}`);
    else parts.push(`${sign}${mag === 1 ? '' : numStr}${unit}`);
  };
  push(q.a, '');
  push(q.b, 'i');
  push(q.c, 'j');
  push(q.d, 'k');
  return parts.length ? parts.join('') : '0';
}

function validateQuaternionObj(q, label) {
  if (!exactKeys(q, ['a', 'b', 'c', 'd'])) fail('MG_SCHEMA', `${label} must have exact keys a, b, c, d`);
  for (const k of ['a', 'b', 'c', 'd']) {
    if (typeof q[k] !== 'number' || !Number.isFinite(q[k])) {
      fail('MG_CELL', `${label}.${k} must be a finite number`);
    }
  }
  return { a: q.a, b: q.b, c: q.c, d: q.d };
}

// ---------- State Validation ----------

export function validateMatrixGraphState(specOrId, state, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  if (!isRecord(state) || state.version !== 1 || state.tool !== spec.tool) {
    fail('MG_SCHEMA', `Invalid state header for ${spec.tool}`);
  }

  if (spec.archetype === 'matrix-grid') {
    const keys = spec.supportsSecondMatrix
      ? ['version', 'tool', 'matrixA', 'matrixB']
      : ['version', 'tool', 'matrixA'];
    if (!exactKeys(state, keys)) fail('MG_SCHEMA', `Invalid matrix state keys for ${spec.tool}`);

    const matA = validateMatrixBlock(spec, state.matrixA, 'matrixA');
    const out = { version: 1, tool: spec.tool, matrixA: matA };

    if (spec.supportsSecondMatrix) {
      let matB = null;
      if (state.matrixB !== null) {
        matB = validateMatrixBlock(spec, state.matrixB, 'matrixB');
      }
      out.matrixB = matB;

      if (spec.tool === 'matrix-mod') {
        const opKind = String(p.op ?? 'mul').toLowerCase();
        if (!MATRIX_MOD_OPS.includes(opKind)) fail('MG_PARAMETER', 'Unsupported matrixModCalc op: ' + opKind);
        const domain = String(p.domain ?? 'mod').toLowerCase();
        if (!MATRIX_MOD_DOMAINS.includes(domain)) fail('MG_PARAMETER', 'Unsupported matrixModCalc domain: ' + domain);
        if (domain === 'mod') {
          const modStr = String(p.modulus ?? '257').trim();
          if (!/^\d+$/.test(modStr) || BigInt(modStr) < 2n) {
            fail('MG_PARAMETER', 'Modulus must be an integer >= 2');
          }
        }
        if (opKind === 'pow') {
          const expStr = String(p.exponent ?? '2').trim();
          if (!/^[+-]?\d+$/.test(expStr)) fail('MG_PARAMETER', 'Exponent must be an integer');
        }
        if (MATRIX_MOD_SQUARE.has(opKind) && matA.length !== matA[0].length) {
          fail('MG_SHAPE', `Operation "${opKind}" requires a square matrixA`);
        }
        if (MATRIX_MOD_BINARY.has(opKind)) {
          if (!matB) fail('MG_EMPTY', `Binary operation "${opKind}" requires matrixB`);
          if ((opKind === 'add' || opKind === 'sub') && (matA.length !== matB.length || matA[0].length !== matB[0].length)) {
            fail('MG_SHAPE', `Operation "${opKind}" requires matrixA and matrixB to share dimensions`);
          }
          if (opKind === 'mul' && matA[0].length !== matB.length) {
            fail('MG_SHAPE', `Matrix multiplication requires cols(A)=${matA[0].length} === rows(B)=${matB.length}`);
          }
        }
      }

      if (spec.tool === 'd2-matrix') {
        const mode = String(p.mode ?? 'det');
        if (!D2_MATRIX_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported d2-matrix mode: ' + mode);
        if (D2_MATRIX_SQUARE.has(mode) && matA.length !== matA[0].length) {
          fail('MG_SHAPE', `Mode "${mode}" requires a square matrixA`);
        }
        if (mode === 'power') {
          const k = Number(String(p.power ?? '2').trim() || '2');
          if (!Number.isSafeInteger(k) || k < 0) fail('MG_PARAMETER', 'Matrix power must be a non-negative integer');
        }
        if (mode === 'scalar' && p.scalar !== undefined && String(p.scalar).trim() !== '') {
          parseRationalCell(p.scalar, 'scalar');
        }
        if (D2_MATRIX_BINARY.has(mode)) {
          if (!matB) fail('MG_EMPTY', `Binary mode "${mode}" requires matrixB`);
          if ((mode === 'add' || mode === 'sub') && (matA.length !== matB.length || matA[0].length !== matB[0].length)) {
            fail('MG_SHAPE', `Mode "${mode}" requires matching matrix dimensions`);
          }
          if (mode === 'mul' && matA[0].length !== matB.length) {
            fail('MG_SHAPE', 'Matrix multiplication requires cols(A) === rows(B)');
          }
          if (mode === 'div' && (matB.length !== matB[0].length || matA[0].length !== matB.length)) {
            fail('MG_SHAPE', 'Matrix division requires square matrixB with rows(B) === cols(A)');
          }
          if (mode === 'passage' && (matA.length !== matB.length || matB.length !== matB[0].length)) {
            fail('MG_SHAPE', 'Change-of-basis requires two square matrices of identical order');
          }
          if (mode === 'cross') {
            const lenA = matA.length === 1 ? matA[0].length : matA[0].length === 1 ? matA.length : -1;
            const lenB = matB.length === 1 ? matB[0].length : matB[0].length === 1 ? matB.length : -1;
            if (lenA !== 3 || lenB !== 3) fail('MG_SHAPE', 'Cross product requires two 3D vectors');
          }
          if (mode === 'dot') {
            const lenA = matA.length === 1 ? matA[0].length : matA[0].length === 1 ? matA.length : -1;
            const lenB = matB.length === 1 ? matB[0].length : matB[0].length === 1 ? matB.length : -1;
            if (lenA < 1 || lenA !== lenB) fail('MG_SHAPE', 'Dot product requires two vectors of identical length');
          }
        }
      }
    }

    if (spec.tool === 'math-matrix') {
      const mode = String(p.mode ?? 'det');
      if (!['det', 'rank', 'inverse'].includes(mode)) fail('MG_PARAMETER', 'Unsupported math-matrix mode: ' + mode);
      if ((mode === 'det' || mode === 'inverse') && matA.length !== matA[0].length) {
        fail('MG_SHAPE', `Mode "${mode}" requires a square matrix`);
      }
    }
    if (spec.tool === 'd2-eigen') {
      const mode = String(p.mode ?? 'values');
      if (!EIGEN_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported eigen mode: ' + mode);
    }
    if (spec.tool === 'e2-cmatconj') {
      const mode = String(p.mode ?? 'conj');
      if (!CMAT_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported complex matrix mode: ' + mode);
    }
    if (spec.tool === 'e2-schur' && p.tol !== undefined && String(p.tol).trim() !== '') {
      const tol = Number(p.tol);
      if (!Number.isFinite(tol) || tol <= 0) fail('MG_PARAMETER', 'Convergence tolerance must be a positive finite number');
    }
    if (spec.tool === 'e2-matrixexp') {
      if (p.t !== undefined && String(p.t).trim() !== '' && !Number.isFinite(Number(p.t))) {
        fail('MG_PARAMETER', 'Parameter t must be a finite number');
      }
      if (p.terms !== undefined && String(p.terms).trim() !== '') {
        const terms = Number(p.terms);
        if (!Number.isInteger(terms) || terms < 4 || terms > 500) {
          fail('MG_PARAMETER', 'Taylor terms must be an integer in 4..500');
        }
      }
    }
    if (spec.tool === 'spiral-matrix') {
      const dir = String(p.dir ?? 'cw');
      if (!SPIRAL_DIRS.includes(dir)) fail('MG_PARAMETER', 'Spiral direction must be cw or ccw');
      if (p.cols !== undefined && String(p.cols).trim() !== '') {
        const cols = Number(p.cols);
        if (!Number.isInteger(cols) || cols < 0 || cols > 256) {
          fail('MG_PARAMETER', 'Spiral cols must be an integer in 0..256');
        }
      }
    }
    return out;
  }

  if (spec.archetype === 'kmap-truth') {
    if (!exactKeys(state, ['version', 'tool', 'vars', 'cells', 'assignment'])) {
      fail('MG_SCHEMA', `Invalid K-Map state keys for ${spec.tool}`);
    }
    const layout = kmapLayout(state.vars?.length, state.vars);
    if (!dense(state.cells) || state.cells.length !== layout.rows || state.cells.some(r => !dense(r) || r.length !== layout.cols)) {
      fail('MG_SHAPE', `K-Map cells must form a ${layout.rows}x${layout.cols} Gray-code grid`);
    }
    const cells = state.cells.map((row, r) => row.map((v, c) => {
      const s = String(v).toUpperCase();
      if (!KMAP_STATES.includes(s)) fail('MG_CELL', `K-Map cell (${r + 1},${c + 1}) must be 0, 1, or X`);
      return s;
    }));
    if (!isRecord(state.assignment)) fail('MG_SCHEMA', 'assignment must be a plain object');
    const assignment = {};
    for (const v of layout.vars) {
      const val = own(state.assignment, v) ? state.assignment[v] : 0;
      if (val !== 0 && val !== 1) fail('MG_CELL', `Assignment for ${v} must be 0 or 1`);
      assignment[v] = val;
    }
    if (spec.tool === 'd2-boolean') {
      const mode = String(p.mode ?? 'truth');
      if (!D2_BOOL_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported d2-boolean mode: ' + mode);
    }
    if (spec.tool === 'd4-boolean') {
      const mode = String(p.mode ?? 'eval');
      if (!D4_BOOL_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported d4-boolean mode: ' + mode);
    }
    return { version: 1, tool: spec.tool, vars: [...layout.vars], cells, assignment };
  }

  if (spec.archetype === 'graph-editor') {
    if (spec.tool === 'e2-graphalgo') {
      if (!exactKeys(state, ['version', 'tool', 'directed', 'nodes', 'edges', 'source', 'target'])) {
        fail('MG_SCHEMA', 'Invalid graph editor state keys');
      }
      if (typeof state.directed !== 'boolean') fail('MG_SCHEMA', 'directed must be a boolean');
      if (!dense(state.nodes) || state.nodes.length < spec.minNodes || state.nodes.length > spec.maxNodes) {
        fail('MG_SIZE', `Graph must contain ${spec.minNodes}..${spec.maxNodes} nodes`);
      }
      const nodeSet = new Set();
      for (const node of state.nodes) {
        if (typeof node !== 'string' || !/^[A-Za-z0-9_]+$/.test(node)) {
          fail('MG_TOKEN', `Invalid node identifier: "${node}"`);
        }
        if (nodeSet.has(node)) fail('MG_GRAPH', `Duplicate node identifier: "${node}"`);
        nodeSet.add(node);
      }
      if (!dense(state.edges) || state.edges.length < 1 || state.edges.length > spec.maxEdges) {
        fail('MG_SIZE', `Graph must contain 1..${spec.maxEdges} edges`);
      }
      const mode = String(p.mode ?? 'dijkstra');
      if (!GRAPH_ALGO_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported graph algorithm mode: ' + mode);

      const usedNodes = new Set();
      const edges = state.edges.map((e, idx) => {
        if (!exactKeys(e, ['from', 'to', 'weight'])) fail('MG_SCHEMA', `Edge ${idx + 1} must have exact keys from, to, weight`);
        if (!nodeSet.has(e.from) || !nodeSet.has(e.to)) {
          fail('MG_GRAPH', `Edge ${idx + 1} references an undeclared node`);
        }
        if (typeof e.weight !== 'number' || !Number.isFinite(e.weight)) {
          fail('MG_CELL', `Edge ${idx + 1} weight must be a finite number`);
        }
        if (mode === 'dijkstra' && e.weight < 0) {
          fail('MG_GRAPH', `Dijkstra requires non-negative edge weights (edge ${idx + 1}: ${e.weight})`);
        }
        usedNodes.add(e.from);
        usedNodes.add(e.to);
        return { from: e.from, to: e.to, weight: e.weight };
      });
      const source = String((p.source !== undefined && p.source !== '') ? p.source : state.source).trim();
      const target = String((p.target !== undefined && p.target !== '') ? p.target : state.target).trim();
      if (mode === 'dijkstra') {
        if (!usedNodes.has(source) || !usedNodes.has(target)) {
          fail('MG_GRAPH', 'Dijkstra source and target must appear in the edge list');
        }
      }
      return {
        version: 1,
        tool: spec.tool,
        directed: state.directed,
        nodes: [...state.nodes],
        edges,
        source,
        target,
      };
    }

    if (spec.tool === 'd2-graph') {
      if (!exactKeys(state, ['version', 'tool', 'variant', 'grid', 'pyramid'])) {
        fail('MG_SCHEMA', 'Invalid d2-graph state keys');
      }
      const mode = String(p.mode ?? state.variant ?? 'grid');
      if (!D2_GRAPH_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported d2-graph mode: ' + mode);
      if (!D2_GRAPH_MODES.includes(state.variant)) fail('MG_SCHEMA', 'd2-graph variant must be grid or pyramid');

      if (mode === 'grid') {
        if (!dense(state.grid) || state.grid.length < spec.minRows || state.grid.length > spec.maxRows) {
          fail('MG_SIZE', `Grid height must be in ${spec.minRows}..${spec.maxRows}`);
        }
        const cols = dense(state.grid[0]) ? state.grid[0].length : 0;
        if (cols < spec.minCols || cols > spec.maxCols) {
          fail('MG_SIZE', `Grid width must be in ${spec.minCols}..${spec.maxCols}`);
        }
        let sCount = 0;
        let eCount = 0;
        const grid = state.grid.map((row, r) => {
          if (!dense(row) || row.length !== cols) fail('MG_SHAPE', `Grid row ${r + 1} must have ${cols} columns`);
          return row.map((ch, c) => {
            if (!['.', '#', 'S', 'E'].includes(ch)) {
              fail('MG_CELL', `Grid cell (${r + 1},${c + 1}) must be ".", "#", "S", or "E"`);
            }
            if (ch === 'S') sCount++;
            if (ch === 'E') eCount++;
            return ch;
          });
        });
        if (sCount !== 1 || eCount !== 1) fail('MG_GRAPH', 'Grid shortest-path requires exactly one S and one E');
        return { version: 1, tool: spec.tool, variant: 'grid', grid, pyramid: structuredClone(state.pyramid ?? [[3], [7, 4]]) };
      }

      if (!dense(state.pyramid) || state.pyramid.length < 1 || state.pyramid.length > spec.maxPyramidHeight) {
        fail('MG_SIZE', `Number pyramid height must be in 1..${spec.maxPyramidHeight}`);
      }
      const pyramid = state.pyramid.map((row, r) => {
        if (!dense(row) || row.length !== r + 1) {
          fail('MG_SHAPE', `Pyramid row ${r + 1} must contain exactly ${r + 1} numbers`);
        }
        return row.map((v, c) => {
          if (typeof v !== 'number' || !Number.isFinite(v)) {
            fail('MG_CELL', `Pyramid cell (${r + 1},${c + 1}) must be a finite number`);
          }
          return v;
        });
      });
      return {
        version: 1,
        tool: spec.tool,
        variant: 'pyramid',
        grid: structuredClone(state.grid ?? [['S', '.'], ['.', 'E']]),
        pyramid,
      };
    }
  }

  if (spec.archetype === 'structured-tuple') {
    if (spec.tool === 'e2-quaternion') {
      if (!exactKeys(state, ['version', 'tool', 'q1', 'q2'])) {
        fail('MG_SCHEMA', 'Invalid quaternion state keys');
      }
      const mode = String(p.mode ?? 'norm');
      if (!QUAT_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported quaternion mode: ' + mode);
      const q1 = validateQuaternionObj(state.q1, 'q1');
      if ((mode === 'inverse' || mode === 'normalize') && Math.hypot(q1.a, q1.b, q1.c, q1.d) === 0) {
        fail('MG_CELL', `Mode "${mode}" requires a non-zero quaternion q1`);
      }
      let q2 = null;
      if (state.q2 !== null) q2 = validateQuaternionObj(state.q2, 'q2');
      if (QUAT_BINARY.has(mode) && !q2) fail('MG_EMPTY', `Binary quaternion mode "${mode}" requires q2`);
      return { version: 1, tool: spec.tool, q1, q2 };
    }

    if (spec.tool === 'd2-plot') {
      if (!exactKeys(state, ['version', 'tool', 'variant', 'points', 'expr', 'a', 'b', 'samples'])) {
        fail('MG_SCHEMA', 'Invalid plot state keys');
      }
      const mode = String(p.mode ?? state.variant ?? 'points');
      if (!PLOT_MODES.includes(mode)) fail('MG_PARAMETER', 'Unsupported plot mode: ' + mode);
      if (!PLOT_MODES.includes(state.variant)) fail('MG_SCHEMA', 'Plot variant must be points or function');
      if (mode === 'points') {
        if (!dense(state.points) || state.points.length < spec.minPoints || state.points.length > spec.maxPoints) {
          fail('MG_SIZE', `Plot point list must contain ${spec.minPoints}..${spec.maxPoints} points`);
        }
        const points = state.points.map((pt, i) => {
          if (!exactKeys(pt, ['x', 'y'])) fail('MG_SCHEMA', `Point ${i + 1} must have exact keys x and y`);
          if (typeof pt.x !== 'number' || !Number.isFinite(pt.x) || typeof pt.y !== 'number' || !Number.isFinite(pt.y)) {
            fail('MG_CELL', `Point ${i + 1} coordinates must be finite numbers`);
          }
          return { x: pt.x, y: pt.y };
        });
        return {
          version: 1,
          tool: spec.tool,
          variant: 'points',
          points,
          expr: String(state.expr ?? 'x^2'),
          a: Number.isFinite(state.a) ? state.a : -10,
          b: Number.isFinite(state.b) ? state.b : 10,
          samples: Number.isInteger(state.samples) ? state.samples : 50,
        };
      }
      const expr = String(state.expr ?? '').trim();
      if (!expr) fail('MG_EMPTY', 'Function plot requires a non-empty f(x) expression');
      if (typeof state.a !== 'number' || !Number.isFinite(state.a) || typeof state.b !== 'number' || !Number.isFinite(state.b) || state.a >= state.b) {
        fail('MG_PARAMETER', 'Function plot requires finite bounds a < b');
      }
      if (!Number.isInteger(state.samples) || state.samples < 2 || state.samples > 2000) {
        fail('MG_SIZE', 'Function plot samples must be an integer in 2..2000');
      }
      return {
        version: 1,
        tool: spec.tool,
        variant: 'function',
        points: structuredClone(state.points ?? [{ x: 0, y: 0 }, { x: 1, y: 1 }]),
        expr,
        a: state.a,
        b: state.b,
        samples: state.samples,
      };
    }

    if (spec.tool === 'e2-shapes') {
      if (!exactKeys(state, ['version', 'tool', 'queryKind', 'count', 'name'])) {
        fail('MG_SCHEMA', 'Invalid shape descriptor state keys');
      }
      const dim = String(p.dim ?? 'both');
      if (!SHAPE_DIMS.includes(dim)) fail('MG_PARAMETER', 'Shape dimension must be both, 2d, or 3d');
      if (!['count', 'name'].includes(state.queryKind)) fail('MG_SCHEMA', 'queryKind must be count or name');
      if (state.queryKind === 'count') {
        if (!Number.isInteger(state.count) || state.count < spec.minCount || state.count > spec.maxCount) {
          fail('MG_SIZE', `Side/face count must be an integer in ${spec.minCount}..${spec.maxCount}`);
        }
        return { version: 1, tool: spec.tool, queryKind: 'count', count: state.count, name: String(state.name ?? '') };
      }
      const name = String(state.name ?? '').trim();
      if (!name || !/^[A-Za-zÀ-ÿ0-9 -]{2,64}$/.test(name)) {
        fail('MG_TOKEN', 'Shape name must be 2..64 letters/digits/hyphens');
      }
      return { version: 1, tool: spec.tool, queryKind: 'name', count: Number.isInteger(state.count) ? state.count : 6, name };
    }
  }

  fail('MG_TOOL', 'Unsupported tool: ' + spec.tool);
}

// ---------- Serialization ----------

export function serializeMatrixGraph(specOrId, state, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  const clean = validateMatrixGraphState(spec, state, p);

  if (spec.archetype === 'matrix-grid') {
    if (spec.tool === 'spiral-matrix' && p.direction === 'encode') {
      return clean.matrixA.map(row => row.join('')).join('');
    }
    return serializeMatrixRows(clean.matrixA, spec.cellType);
  }

  if (spec.archetype === 'kmap-truth') {
    return kmapToBooleanExpr(clean);
  }

  if (spec.tool === 'e2-graphalgo') {
    const mode = String(p.mode ?? 'dijkstra');
    const arrow = (mode === 'topo' || clean.directed) ? '->' : '-';
    return clean.edges.map(e => `${e.from}${arrow}${e.to}:${e.weight}`).join('\n');
  }

  if (spec.tool === 'd2-graph') {
    const mode = String(p.mode ?? clean.variant ?? 'grid');
    if (mode === 'pyramid') return clean.pyramid.map(row => row.join(' ')).join('\n');
    return clean.grid.map(row => row.join('')).join('\n');
  }

  if (spec.tool === 'e2-quaternion') {
    return formatQuaternion(clean.q1);
  }

  if (spec.tool === 'd2-plot') {
    const mode = String(p.mode ?? clean.variant ?? 'points');
    if (mode === 'function') return clean.expr;
    return clean.points.map(pt => `${pt.x},${pt.y}`).join(';');
  }

  if (spec.tool === 'e2-shapes') {
    return clean.queryKind === 'count' ? String(clean.count) : clean.name;
  }

  fail('MG_TOOL', 'Cannot serialize tool: ' + spec.tool);
}

// ---------- Parsing ----------

export function parseMatrixGraph(specOrId, text, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);

  if (spec.archetype === 'matrix-grid') {
    const matA = parseMatrixTextBlock(spec, text);
    if (spec.supportsSecondMatrix) {
      const bSrc = spec.tool === 'matrix-mod' ? (p.matrixB ?? '') : (p.m2 ?? '');
      const matB = String(bSrc).trim() ? parseMatrixTextBlock(spec, String(bSrc)) : null;
      return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, matrixA: matA, matrixB: matB }, p);
    }
    return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, matrixA: matA }, p);
  }

  if (spec.archetype === 'kmap-truth') {
    const source = normalizeDoc(text);
    const assignSrc = spec.tool === 'd2-boolean' ? (p.assign ?? '') : (p.env ?? '');
    const assignMap = parseAssignmentString(assignSrc);
    // Support explicit K-Map tri-state notation: "KMAP A,B,C: 0 1 X 1 / 1 0 0 X"
    const km = source.match(/^KMAP\s+([A-Z](?:\s*,\s*[A-Z]){1,3})\s*:\s*(.+)$/is);
    if (km) {
      const vars = km[1].toUpperCase().split(',').map(v => v.trim());
      const layout = kmapLayout(vars.length, vars);
      const rowTokens = km[2].split(/\n|\//).map(r => r.trim()).filter(Boolean);
      if (rowTokens.length !== layout.rows) {
        fail('MG_SHAPE', `K-Map for ${vars.length} variables requires ${layout.rows} rows`);
      }
      const cells = rowTokens.map(row => {
        const vals = row.split(/[\s,]+/).filter(Boolean).map(v => v.toUpperCase());
        if (vals.length !== layout.cols) fail('MG_SHAPE', `Each K-Map row requires ${layout.cols} cells`);
        return vals;
      });
      const assignment = Object.fromEntries(vars.map(v => [v, assignMap[v] ?? 0]));
      return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, vars, cells, assignment }, p);
    }
    return booleanExprToKmap(spec, source, assignMap);
  }

  if (spec.tool === 'e2-graphalgo') {
    const source = normalizeDoc(text);
    const lines = source.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) fail('MG_EMPTY', 'Edge list is empty');
    const nodes = [];
    const seen = new Set();
    const edges = [];
    let directed = false;
    for (const line of lines) {
      const m = line.match(/^([A-Za-z0-9_]+)\s*(->|-)\s*([A-Za-z0-9_]+)(?:\s*[:=]\s*(-?\d+(?:\.\d+)?))?$/);
      if (!m) fail('MG_TOKEN', `Invalid edge syntax: "${line}" (expected A-B:3 or A->B:3)`);
      const [, from, op, to, w] = m;
      if (op === '->') directed = true;
      for (const n of [from, to]) {
        if (!seen.has(n)) { seen.add(n); nodes.push(n); }
      }
      const weight = w === undefined ? 1 : Number(w);
      if (!Number.isFinite(weight)) fail('MG_CELL', `Invalid edge weight in "${line}"`);
      edges.push({ from, to, weight });
    }
    const sourceNode = String(p.source ?? nodes[0] ?? '').trim();
    const targetNode = String(p.target ?? nodes[nodes.length - 1] ?? '').trim();
    return validateMatrixGraphState(
      spec,
      { version: 1, tool: spec.tool, directed, nodes, edges, source: sourceNode, target: targetNode },
      p,
    );
  }

  if (spec.tool === 'd2-graph') {
    const source = normalizeDoc(text);
    const mode = String(p.mode ?? 'grid');
    if (mode === 'pyramid') {
      const rows = source.split('\n').map(l => l.trim()).filter(Boolean).map(line => line.split(/[\s,]+/).filter(Boolean).map(tok => {
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(tok)) fail('MG_CELL', `Invalid pyramid number: "${tok}"`);
        return Number(tok);
      }));
      return validateMatrixGraphState(
        spec,
        { version: 1, tool: spec.tool, variant: 'pyramid', grid: [['S', '.'], ['.', 'E']], pyramid: rows },
        p,
      );
    }
    const grid = source.split('\n').map(l => l.trim()).filter(Boolean).map(line => [...line]);
    return validateMatrixGraphState(
      spec,
      { version: 1, tool: spec.tool, variant: 'grid', grid, pyramid: [[3], [7, 4]] },
      p,
    );
  }

  if (spec.tool === 'e2-quaternion') {
    const q1 = parseQuaternionText(text);
    const q2 = String(p.q2 ?? '').trim() ? parseQuaternionText(p.q2) : null;
    return validateMatrixGraphState(spec, { version: 1, tool: spec.tool, q1, q2 }, p);
  }

  if (spec.tool === 'd2-plot') {
    const mode = String(p.mode ?? 'points');
    if (mode === 'function') {
      const expr = normalizeDoc(text);
      const a = p.a !== undefined && String(p.a).trim() !== '' ? Number(p.a) : -10;
      const b = p.b !== undefined && String(p.b).trim() !== '' ? Number(p.b) : 10;
      const samples = p.n !== undefined && String(p.n).trim() !== '' ? Number(p.n) : 50;
      return validateMatrixGraphState(
        spec,
        { version: 1, tool: spec.tool, variant: 'function', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], expr, a, b, samples },
        p,
      );
    }
    const source = normalizeDoc(text);
    const items = source.split(/\n|;/).map(s => s.trim()).filter(Boolean);
    const points = items.map(line => {
      const m = line.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
      if (!m) fail('MG_TOKEN', `Invalid point syntax: "${line}" (expected x,y)`);
      return { x: Number(m[1]), y: Number(m[2]) };
    });
    return validateMatrixGraphState(
      spec,
      { version: 1, tool: spec.tool, variant: 'points', points, expr: 'x^2', a: -10, b: 10, samples: 50 },
      p,
    );
  }

  if (spec.tool === 'e2-shapes') {
    const source = normalizeDoc(text);
    if (/^[+-]?\d+$/.test(source)) {
      return validateMatrixGraphState(
        spec,
        { version: 1, tool: spec.tool, queryKind: 'count', count: Number(source), name: '' },
        p,
      );
    }
    return validateMatrixGraphState(
      spec,
      { version: 1, tool: spec.tool, queryKind: 'name', count: 6, name: source },
      p,
    );
  }

  fail('MG_TOOL', 'Cannot parse tool: ' + spec.tool);
}

// ---------- Visual Model Immutable Operations ----------

export function resizeMatrixGrid(state, rows, cols, { target = 'matrixA', fill } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'matrix-grid') fail('MG_TOOL', 'resizeMatrixGrid applies only to matrix-grid tools');
  if (target !== 'matrixA' && target !== 'matrixB') fail('MG_PARAMETER', 'target must be matrixA or matrixB');
  if (target === 'matrixB' && !spec.supportsSecondMatrix) fail('MG_PARAMETER', `${spec.tool} has no matrixB`);
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < spec.minRows || rows > spec.maxRows || cols < spec.minCols || cols > spec.maxCols) {
    fail('MG_SIZE', `Matrix dimensions must be in ${spec.minRows}..${spec.maxRows} x ${spec.minCols}..${spec.maxCols}`);
  }
  if (spec.squareOnly && rows !== cols) fail('MG_SHAPE', `${spec.tool} requires a square matrix`);
  const fillVal = validateCellForType(spec.cellType, fill ?? defaultZeroForType(spec.cellType), 'fill');
  const next = structuredClone(state);
  const prev = next[target] ?? [];
  next[target] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (prev[r]?.[c] !== undefined ? prev[r][c] : fillVal)),
  );
  return next;
}

export function transposeMatrixGrid(state, { target = 'matrixA' } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'matrix-grid') fail('MG_TOOL', 'transposeMatrixGrid applies only to matrix-grid tools');
  if (target !== 'matrixA' && target !== 'matrixB') fail('MG_PARAMETER', 'target must be matrixA or matrixB');
  if (target === 'matrixB' && !spec.supportsSecondMatrix) fail('MG_PARAMETER', `${spec.tool} has no matrixB`);
  const mat = state[target];
  if (!dense(mat) || !mat.length || !dense(mat[0])) fail('MG_EMPTY', `${target} is empty`);
  const next = structuredClone(state);
  next[target] = mat[0].map((_, c) => mat.map(row => row[c]));
  return next;
}

export function identityMatrixGrid(state, size, { target = 'matrixA' } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'matrix-grid') fail('MG_TOOL', 'identityMatrixGrid applies only to matrix-grid tools');
  if (spec.cellType === 'char') fail('MG_TOOL', 'Identity matrix is undefined for character grids');
  if (target !== 'matrixA' && target !== 'matrixB') fail('MG_PARAMETER', 'target must be matrixA or matrixB');
  if (target === 'matrixB' && !spec.supportsSecondMatrix) fail('MG_PARAMETER', `${spec.tool} has no matrixB`);
  if (!Number.isInteger(size) || size < spec.minRows || size > Math.min(spec.maxRows, spec.maxCols)) {
    fail('MG_SIZE', `Identity size must be in ${spec.minRows}..${Math.min(spec.maxRows, spec.maxCols)}`);
  }
  const next = structuredClone(state);
  next[target] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => (r === c ? '1' : '0')),
  );
  return next;
}

export function pasteMatrixCsv(state, csvText, { target = 'matrixA' } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'matrix-grid') fail('MG_TOOL', 'pasteMatrixCsv applies only to matrix-grid tools');
  if (target !== 'matrixA' && target !== 'matrixB') fail('MG_PARAMETER', 'target must be matrixA or matrixB');
  if (target === 'matrixB' && !spec.supportsSecondMatrix) fail('MG_PARAMETER', `${spec.tool} has no matrixB`);
  const parsed = parseMatrixTextBlock(spec, csvText);
  const next = structuredClone(state);
  next[target] = parsed;
  return next;
}

export function setMatrixCell(state, row, col, value, { target = 'matrixA' } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'matrix-grid') fail('MG_TOOL', 'setMatrixCell applies only to matrix-grid tools');
  if (target !== 'matrixA' && target !== 'matrixB') fail('MG_PARAMETER', 'target must be matrixA or matrixB');
  const mat = state[target];
  if (!dense(mat) || !Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= mat.length || col >= mat[0].length) {
    fail('MG_POSITION', 'Matrix cell position is out of bounds');
  }
  const validated = validateCellForType(spec.cellType, value, `${target}[${row + 1},${col + 1}]`);
  const next = structuredClone(state);
  next[target][row][col] = validated;
  return next;
}

export function swapMatrixOperands(state) {
  const spec = resolveSpec(state?.tool);
  if (!spec.supportsSecondMatrix) fail('MG_TOOL', `${spec.tool} does not support two matrix operands`);
  if (!state.matrixB) fail('MG_EMPTY', 'matrixB is empty and cannot be swapped');
  const next = structuredClone(state);
  [next.matrixA, next.matrixB] = [next.matrixB, next.matrixA];
  return next;
}

export function setKmapCell(state, row, col, value) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'kmap-truth') fail('MG_TOOL', 'setKmapCell applies only to K-Map tools');
  const clean = validateMatrixGraphState(spec, state);
  const v = String(value).toUpperCase();
  if (!KMAP_STATES.includes(v)) fail('MG_CELL', 'K-Map cell value must be 0, 1, or X');
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.cells.length || col >= clean.cells[0].length) {
    fail('MG_POSITION', 'K-Map cell position is out of bounds');
  }
  clean.cells[row][col] = v;
  return clean;
}

export function cycleKmapCell(state, row, col) {
  const spec = resolveSpec(state?.tool);
  if (spec.archetype !== 'kmap-truth') fail('MG_TOOL', 'cycleKmapCell applies only to K-Map tools');
  const clean = validateMatrixGraphState(spec, state);
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= clean.cells.length || col >= clean.cells[0].length) {
    fail('MG_POSITION', 'K-Map cell position is out of bounds');
  }
  const cur = clean.cells[row][col];
  clean.cells[row][col] = KMAP_STATES[(KMAP_STATES.indexOf(cur) + 1) % KMAP_STATES.length];
  return clean;
}

export function addGraphNode(state, nodeId) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-graphalgo') fail('MG_TOOL', 'addGraphNode applies only to e2-graphalgo');
  if (typeof nodeId !== 'string' || !/^[A-Za-z0-9_]+$/.test(nodeId)) {
    fail('MG_TOKEN', `Invalid node identifier: "${nodeId}"`);
  }
  if (state.nodes.includes(nodeId)) fail('MG_GRAPH', `Node "${nodeId}" already exists`);
  if (state.nodes.length >= spec.maxNodes) fail('MG_SIZE', `Node count cannot exceed ${spec.maxNodes}`);
  const next = structuredClone(state);
  next.nodes.push(nodeId);
  return next;
}

export function removeGraphNode(state, nodeId) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-graphalgo') fail('MG_TOOL', 'removeGraphNode applies only to e2-graphalgo');
  if (!state.nodes.includes(nodeId)) fail('MG_GRAPH', `Node "${nodeId}" does not exist`);
  const next = structuredClone(state);
  next.nodes = next.nodes.filter(n => n !== nodeId);
  next.edges = next.edges.filter(e => e.from !== nodeId && e.to !== nodeId);
  if (next.source === nodeId) next.source = next.nodes[0] ?? '';
  if (next.target === nodeId) next.target = next.nodes[next.nodes.length - 1] ?? '';
  return next;
}

export function upsertGraphEdge(state, from, to, weight = 1) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-graphalgo') fail('MG_TOOL', 'upsertGraphEdge applies only to e2-graphalgo');
  for (const id of [from, to]) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_]+$/.test(id)) fail('MG_TOKEN', `Invalid node identifier: "${id}"`);
  }
  if (typeof weight !== 'number' || !Number.isFinite(weight)) fail('MG_CELL', 'Edge weight must be a finite number');
  const next = structuredClone(state);
  for (const id of [from, to]) if (!next.nodes.includes(id)) next.nodes.push(id);
  const idx = next.edges.findIndex(e => (e.from === from && e.to === to) || (!next.directed && e.from === to && e.to === from));
  if (idx >= 0) next.edges[idx] = { from, to, weight };
  else next.edges.push({ from, to, weight });
  return next;
}

export function removeGraphEdge(state, index) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-graphalgo') fail('MG_TOOL', 'removeGraphEdge applies only to e2-graphalgo');
  if (!Number.isInteger(index) || index < 0 || index >= state.edges.length) {
    fail('MG_POSITION', 'Edge index is out of bounds');
  }
  const next = structuredClone(state);
  next.edges.splice(index, 1);
  return next;
}

export function graphAdjacencySummary(state) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-graphalgo') fail('MG_TOOL', 'graphAdjacencySummary applies only to e2-graphalgo');
  const clean = validateMatrixGraphState(spec, state, { mode: 'components' });
  const degree = Object.fromEntries(clean.nodes.map(n => [n, 0]));
  for (const e of clean.edges) {
    degree[e.from]++;
    if (e.from !== e.to) degree[e.to]++;
  }
  const weights = clean.edges.map(e => e.weight);
  return {
    nodeCount: clean.nodes.length,
    edgeCount: clean.edges.length,
    directed: clean.directed,
    minWeight: Math.min(...weights),
    maxWeight: Math.max(...weights),
    hasNegativeWeight: weights.some(w => w < 0),
    degree,
  };
}

export function setGridGraphCell(state, row, col, kind) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'd2-graph') fail('MG_TOOL', 'setGridGraphCell applies only to d2-graph');
  if (!['.', '#', 'S', 'E'].includes(kind)) fail('MG_CELL', 'Grid cell kind must be ".", "#", "S", or "E"');
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= state.grid.length || col >= state.grid[0].length) {
    fail('MG_POSITION', 'Grid position is out of bounds');
  }
  const next = structuredClone(state);
  if (kind === 'S' || kind === 'E') {
    for (let r = 0; r < next.grid.length; r++) {
      for (let c = 0; c < next.grid[r].length; c++) {
        if (next.grid[r][c] === kind) next.grid[r][c] = '.';
      }
    }
  }
  next.grid[row][col] = kind;
  return next;
}

export function resizePyramidRows(state, height) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'd2-graph') fail('MG_TOOL', 'resizePyramidRows applies only to d2-graph');
  if (!Number.isInteger(height) || height < 1 || height > spec.maxPyramidHeight) {
    fail('MG_SIZE', `Pyramid height must be in 1..${spec.maxPyramidHeight}`);
  }
  const next = structuredClone(state);
  next.variant = 'pyramid';
  next.pyramid = Array.from({ length: height }, (_, r) =>
    Array.from({ length: r + 1 }, (_, c) => (state.pyramid?.[r]?.[c] !== undefined ? state.pyramid[r][c] : 1)),
  );
  return next;
}

export function setQuaternionComponent(state, target, component, value) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-quaternion') fail('MG_TOOL', 'setQuaternionComponent applies only to e2-quaternion');
  if (target !== 'q1' && target !== 'q2') fail('MG_PARAMETER', 'target must be q1 or q2');
  if (!['a', 'b', 'c', 'd'].includes(component)) fail('MG_PARAMETER', 'component must be a, b, c, or d');
  if (typeof value !== 'number' || !Number.isFinite(value)) fail('MG_CELL', 'Quaternion component must be a finite number');
  const next = structuredClone(state);
  if (!next[target]) next[target] = { a: 0, b: 0, c: 0, d: 0 };
  next[target][component] = value;
  return next;
}

export function addPlotPoint(state, x, y) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'd2-plot') fail('MG_TOOL', 'addPlotPoint applies only to d2-plot');
  if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
    fail('MG_CELL', 'Plot point coordinates must be finite numbers');
  }
  const next = structuredClone(state);
  next.variant = 'points';
  next.points.push({ x, y });
  return validateMatrixGraphState(spec, next, { mode: 'points' });
}

export function removePlotPoint(state, index) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'd2-plot') fail('MG_TOOL', 'removePlotPoint applies only to d2-plot');
  if (!Number.isInteger(index) || index < 0 || index >= state.points.length) {
    fail('MG_POSITION', 'Point index is out of bounds');
  }
  const next = structuredClone(state);
  next.points.splice(index, 1);
  return validateMatrixGraphState(spec, next, { mode: 'points' });
}

export function setShapeQuery(state, { queryKind, count, name } = {}) {
  const spec = resolveSpec(state?.tool);
  if (spec.tool !== 'e2-shapes') fail('MG_TOOL', 'setShapeQuery applies only to e2-shapes');
  const next = structuredClone(state);
  if (queryKind !== undefined) next.queryKind = queryKind;
  if (count !== undefined) next.count = count;
  if (name !== undefined) next.name = name;
  return validateMatrixGraphState(spec, next);
}

// ---------- Presets & Defaults (All 18 Ops) ----------

export const MATRIX_GRAPH_PRESETS = Object.freeze({
  'matrix-mod': Object.freeze([
    () => ({ version: 1, tool: 'matrix-mod', matrixA: [['1', '2'], ['3', '5']], matrixB: [['2', '0'], ['1', '3']] }),
    () => ({ version: 1, tool: 'matrix-mod', matrixA: [['3', '2'], ['5', '7']], matrixB: null }),
  ]),
  'math-matrix': Object.freeze([
    () => ({ version: 1, tool: 'math-matrix', matrixA: [['1', '2'], ['3', '4']] }),
    () => ({ version: 1, tool: 'math-matrix', matrixA: [['1/2', '1/3'], ['1', '2']] }),
  ]),
  'd2-matrix': Object.freeze([
    () => ({ version: 1, tool: 'd2-matrix', matrixA: [['1', '2'], ['3', '4']], matrixB: [['0', '1'], ['1', '0']] }),
    () => ({ version: 1, tool: 'd2-matrix', matrixA: [['2', '1'], ['1', '3']], matrixB: [['1', '0'], ['0', '1']] }),
  ]),
  'd2-eigen': Object.freeze([
    () => ({ version: 1, tool: 'd2-eigen', matrixA: [['2', '1'], ['1', '2']] }),
    () => ({ version: 1, tool: 'd2-eigen', matrixA: [['4', '1'], ['2', '3']] }),
  ]),
  'e2-cmatconj': Object.freeze([
    () => ({ version: 1, tool: 'e2-cmatconj', matrixA: [['1+2i', '3'], ['-i', '4-i']] }),
    () => ({ version: 1, tool: 'e2-cmatconj', matrixA: [['2-3i', 'i'], ['0', '5+2i']] }),
  ]),
  'e2-hermite': Object.freeze([
    () => ({ version: 1, tool: 'e2-hermite', matrixA: [['2', '4', '4'], ['-6', '6', '12'], ['10', '-4', '-16']] }),
    () => ({ version: 1, tool: 'e2-hermite', matrixA: [['6', '4'], ['3', '5']] }),
  ]),
  'e2-schur': Object.freeze([
    () => ({ version: 1, tool: 'e2-schur', matrixA: [['2', '1'], ['1', '2']] }),
    () => ({ version: 1, tool: 'e2-schur', matrixA: [['0', '-1'], ['1', '0']] }),
  ]),
  'e2-trigonal': Object.freeze([
    () => ({ version: 1, tool: 'e2-trigonal', matrixA: [['0', '-1'], ['1', '0']] }),
    () => ({ version: 1, tool: 'e2-trigonal', matrixA: [['3', '1'], ['0', '2']] }),
  ]),
  'e2-matrixexp': Object.freeze([
    () => ({ version: 1, tool: 'e2-matrixexp', matrixA: [['0', '-1'], ['1', '0']] }),
    () => ({ version: 1, tool: 'e2-matrixexp', matrixA: [['1', '0'], ['0', '2']] }),
  ]),
  'spiral-matrix': Object.freeze([
    () => ({
      version: 1,
      tool: 'spiral-matrix',
      matrixA: [['A', 'B', 'C'], ['H', 'I', 'D'], ['G', 'F', 'E']],
    }),
    () => ({
      version: 1,
      tool: 'spiral-matrix',
      matrixA: [['F', 'L', 'A', 'G'], ['E', 'N', 'D', '{'], ['}', '4', '2', '}']],
    }),
  ]),
  'd2-boolean': Object.freeze([
    () => ({
      version: 1,
      tool: 'd2-boolean',
      vars: ['A', 'B', 'C'],
      cells: [['0', '1', '1', '0'], ['0', '1', '1', '1']],
      assignment: { A: 1, B: 0, C: 1 },
    }),
    () => ({
      version: 1,
      tool: 'd2-boolean',
      vars: ['A', 'B'],
      cells: [['0', '1'], ['1', '0']],
      assignment: { A: 1, B: 0 },
    }),
  ]),
  'd4-boolean': Object.freeze([
    () => ({
      version: 1,
      tool: 'd4-boolean',
      vars: ['A', 'B', 'C'],
      cells: [['0', '1', '1', '0'], ['0', '1', '1', '1']],
      assignment: { A: 1, B: 0, C: 1 },
    }),
    () => ({
      version: 1,
      tool: 'd4-boolean',
      vars: ['A', 'B'],
      cells: [['0', '0'], ['0', '1']],
      assignment: { A: 1, B: 1 },
    }),
  ]),
  'd4-kmap': Object.freeze([
    () => ({
      version: 1,
      tool: 'd4-kmap',
      vars: ['A', 'B', 'C'],
      cells: [['0', '1', '1', '0'], ['0', '1', '1', '0']],
      assignment: { A: 0, B: 0, C: 0 },
    }),
    () => ({
      version: 1,
      tool: 'd4-kmap',
      vars: ['A', 'B', 'C', 'D'],
      cells: [
        ['1', '1', '0', '0'],
        ['1', 'X', '0', '0'],
        ['0', '0', '1', '1'],
        ['0', '0', 'X', '1'],
      ],
      assignment: { A: 0, B: 0, C: 0, D: 0 },
    }),
  ]),
  'd2-graph': Object.freeze([
    () => ({
      version: 1,
      tool: 'd2-graph',
      variant: 'grid',
      grid: [
        ['S', '.', '.', '#'],
        ['.', '#', '.', '.'],
        ['.', '.', '.', 'E'],
      ],
      pyramid: [[3], [7, 4], [2, 4, 6], [8, 5, 9, 3]],
    }),
    () => ({
      version: 1,
      tool: 'd2-graph',
      variant: 'pyramid',
      grid: [['S', '.'], ['.', 'E']],
      pyramid: [[3], [7, 4], [2, 4, 6], [8, 5, 9, 3]],
    }),
  ]),
  'e2-graphalgo': Object.freeze([
    () => ({
      version: 1,
      tool: 'e2-graphalgo',
      directed: false,
      nodes: ['A', 'B', 'C', 'D'],
      edges: [
        { from: 'A', to: 'B', weight: 2 },
        { from: 'B', to: 'C', weight: 3 },
        { from: 'A', to: 'D', weight: 1 },
        { from: 'D', to: 'C', weight: 2 },
      ],
      source: 'A',
      target: 'C',
    }),
    () => ({
      version: 1,
      tool: 'e2-graphalgo',
      directed: true,
      nodes: ['A', 'B', 'C', 'D'],
      edges: [
        { from: 'A', to: 'B', weight: 1 },
        { from: 'A', to: 'C', weight: 1 },
        { from: 'B', to: 'D', weight: 1 },
        { from: 'C', to: 'D', weight: 1 },
      ],
      source: 'A',
      target: 'D',
    }),
  ]),
  'e2-quaternion': Object.freeze([
    () => ({
      version: 1,
      tool: 'e2-quaternion',
      q1: { a: 1, b: 2, c: 3, d: 4 },
      q2: { a: 1, b: -1, c: 0, d: 2 },
    }),
    () => ({
      version: 1,
      tool: 'e2-quaternion',
      q1: { a: 0, b: 1, c: 0, d: 0 },
      q2: { a: 0, b: 0, c: 1, d: 0 },
    }),
  ]),
  'd2-plot': Object.freeze([
    () => ({
      version: 1,
      tool: 'd2-plot',
      variant: 'points',
      points: [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 4 }, { x: 3, y: 9 }],
      expr: 'x^2',
      a: -5,
      b: 5,
      samples: 40,
    }),
    () => ({
      version: 1,
      tool: 'd2-plot',
      variant: 'function',
      points: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
      expr: 'sin(x)',
      a: -3.14,
      b: 3.14,
      samples: 60,
    }),
  ]),
  'e2-shapes': Object.freeze([
    () => ({ version: 1, tool: 'e2-shapes', queryKind: 'count', count: 12, name: '' }),
    () => ({ version: 1, tool: 'e2-shapes', queryKind: 'name', count: 20, name: 'icosaedre' }),
  ]),
});

export function defaultMatrixGraphState(specOrId, params = {}) {
  const spec = resolveSpec(specOrId);
  const p = extractParams(params);
  if (spec.tool === 'd2-graph' && p.mode === 'pyramid') {
    return validateMatrixGraphState(spec, MATRIX_GRAPH_PRESETS['d2-graph'][1](), p);
  }
  if (spec.tool === 'd2-plot' && p.mode === 'function') {
    return validateMatrixGraphState(spec, MATRIX_GRAPH_PRESETS['d2-plot'][1](), p);
  }
  if (spec.tool === 'e2-graphalgo' && p.mode === 'topo') {
    return validateMatrixGraphState(spec, MATRIX_GRAPH_PRESETS['e2-graphalgo'][1](), p);
  }
  return validateMatrixGraphState(spec, MATRIX_GRAPH_PRESETS[spec.tool][0](), p);
}

// ---------- Invocation Builder ----------

export function buildMatrixGraphInvocation(op, state, params = {}, direction) {
  if (!isRecord(op) || typeof op.id !== 'string') fail('MG_SCHEMA', 'Operation metadata object is required');
  const spec = op.inputEditor?.kind === 'matrix-graph'
    ? matrixGraphDeclaration(op)
    : resolveSpec(op.id);

  const explicitParams = isRecord(params) ? params : {};
  const mergedParams = {};
  for (const p of op.params || []) {
    if (p.default !== undefined) mergedParams[p.key] = p.default;
  }
  for (const [k, v] of Object.entries(explicitParams)) {
    if (!RESERVED_KEYS.has(k) && v !== undefined) mergedParams[k] = v;
  }
  if ((spec.tool === 'd2-graph' || spec.tool === 'd2-plot') && explicitParams.mode === undefined && typeof state?.variant === 'string') {
    mergedParams.mode = state.variant;
  }

  const chosenDir = direction
    ?? (spec.supportsDirections ? spec.supportsDirections[0] : (typeof op.run === 'function' ? 'run' : 'decode'));
  if (!['run', 'encode', 'decode'].includes(chosenDir) || typeof op[chosenDir] !== 'function') {
    fail('MG_PARAMETER', `Unsupported direction "${chosenDir}" for ${op.id}`);
  }

  const clean = validateMatrixGraphState(spec, state, mergedParams);
  const text = serializeMatrixGraph(spec, clean, { ...mergedParams, direction: chosenDir });

  const fields = {};
  let primaryInput = text;
  const invocationParams = structuredClone(mergedParams);
  const callParams = structuredClone(mergedParams);

  if (spec.tool === 'matrix-mod') {
    const isBin = MATRIX_MOD_BINARY.has(String(mergedParams.op ?? 'mul').toLowerCase());
    fields.matrixA = text;
    if (isBin && clean.matrixB) fields.matrixB = serializeMatrixRows(clean.matrixB, spec.cellType);
    primaryInput = '';
    invocationParams.matrixB = '';
    callParams.matrixB = fields.matrixB ?? '';
  } else if (spec.tool === 'd2-matrix') {
    const isBin = D2_MATRIX_BINARY.has(String(mergedParams.mode ?? 'det'));
    fields.m = text;
    if (isBin && clean.matrixB) fields.m2 = serializeMatrixRows(clean.matrixB, spec.cellType);
    primaryInput = '';
    invocationParams.m = '';
    invocationParams.m2 = '';
    callParams.m = fields.m;
    callParams.m2 = fields.m2 ?? '';
  } else if (spec.tool === 'e2-quaternion') {
    const isBin = QUAT_BINARY.has(String(mergedParams.mode ?? 'norm'));
    fields.q1 = text;
    if (isBin && clean.q2) fields.q2 = formatQuaternion(clean.q2);
    primaryInput = '';
    invocationParams.q2 = '';
    callParams.q2 = fields.q2 ?? '';
  } else if (spec.tool === 'math-matrix' || spec.tool === 'd2-eigen') {
    invocationParams.m = text;
    callParams.m = text;
  } else if (spec.tool === 'd2-boolean') {
    invocationParams.expr = text;
    callParams.expr = text;
    const assign = formatAssignmentString(clean.vars, clean.assignment);
    invocationParams.assign = assign;
    callParams.assign = assign;
  } else if (spec.tool === 'd4-boolean') {
    const env = formatAssignmentString(clean.vars, clean.assignment);
    invocationParams.env = env;
    callParams.env = env;
  } else if (spec.tool === 'd2-graph') {
    const mode = String(mergedParams.mode ?? clean.variant ?? 'grid');
    invocationParams.mode = mode;
    callParams.mode = mode;
    if (mode === 'pyramid') {
      invocationParams.triangle = text;
      callParams.triangle = text;
    } else {
      invocationParams.grid = text;
      callParams.grid = text;
    }
  } else if (spec.tool === 'e2-graphalgo') {
    if (clean.source) { invocationParams.source = clean.source; callParams.source = clean.source; }
    if (clean.target) { invocationParams.target = clean.target; callParams.target = clean.target; }
  } else if (spec.tool === 'd2-plot') {
    const mode = String(mergedParams.mode ?? clean.variant ?? 'points');
    invocationParams.mode = mode;
    callParams.mode = mode;
    if (mode === 'function') {
      invocationParams.expr = clean.expr;
      invocationParams.a = String(clean.a);
      invocationParams.b = String(clean.b);
      invocationParams.n = String(clean.samples);
      callParams.expr = clean.expr;
      callParams.a = String(clean.a);
      callParams.b = String(clean.b);
      callParams.n = String(clean.samples);
    } else {
      invocationParams.points = text;
      callParams.points = text;
    }
  } else if (spec.tool === 'spiral-matrix' && chosenDir === 'encode') {
    const cols = Number(mergedParams.cols ?? 0) || clean.matrixA[0].length;
    invocationParams.cols = cols;
    callParams.cols = cols;
  }

  const requestFields = Object.fromEntries(
    Object.entries(fields).map(([k, value]) => [k, { kind: 'text', value }]),
  );

  const invocation = {
    schemaVersion: 1,
    opId: op.id,
    direction: chosenDir,
    inputKind: 'text',
    input: primaryInput,
    fields: requestFields,
    params: invocationParams,
  };

  const call = spec.usesSlots
    ? {
        opId: op.id,
        direction: chosenDir,
        input: '',
        params: { ...callParams, fields: structuredClone(requestFields) },
      }
    : {
        opId: op.id,
        direction: chosenDir,
        input: text,
        params: callParams,
      };

  return { text, params: callParams, fields, invocation, call };
}

export function matrixGraphError(error, locale = 'en') {
  if (locale !== 'zh') return error?.message || String(error);
  const map = {
    MG_SCHEMA: '矩阵/图/布尔编辑器状态结构或声明格式无效。',
    MG_TOOL: '不支持该矩阵/图/布尔编辑器类型。',
    MG_EMPTY: '必填矩阵、表达式、边列表或坐标数据为空。',
    MG_LIMIT: '输入文本或表达式长度超出限制。',
    MG_SHAPE: '矩阵维度、方阵约束、真值表行数或金字塔结构不符合要求。',
    MG_SIZE: '行列数、变量数、节点数或采样数超出允许范围。',
    MG_CELL: '单元格包含非法数值、复数、四元数或布尔状态。',
    MG_TOKEN: '输入文本包含非法语法或不可识别的记号。',
    MG_PARAMETER: '参数配置非法或与当前运算模式冲突。',
    MG_GRAPH: '图节点重复、边端点缺失、负权或起终点配置无效。',
    MG_KMAP: '卡诺图变量名必须为互不相同的单个大写字母。',
    MG_POSITION: '目标单元格或条目索引超出范围。',
    MG_CONFLICT: '主输入与结构化槽位存在冲突。',
  };
  return map[error?.code] || error?.message || String(error);
}
