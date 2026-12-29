// Read-only inventory of built-in and official extension contracts. A declaration
// is an observation, never proof of semantic review or an executable node adapter.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../', import.meta.url);
const sha = value => createHash('sha256').update(value).digest('hex');
const count = (rows, test) => rows.filter(test).length;

export async function collectOperationInventory() {
  await import('../../src/core/registerAll.js');
  const { OPS } = await import('../../src/core/registry.js');
  const { OP_FILE_MAP } = await import('../../src/core/lazyTables.generated.js');
  const { operationMetadata, operationMetadataDeclaration, operationDirections } = await import('../../src/core/operationMetadata.js');
  const { ioPresentationDeclaration } = await import('../../src/core/ioPresentation.js');
  const { BATCH_TASK_OPS } = await import('../../src/core/batchTaskContract.js');
  const zh = (await import('../../src/core/eduContent.js')).default;
  const en = (await import('../../src/core/eduContent.en.js')).default;
  const { operationEducation } = await import('../../src/core/operationEducation.js');
  const official = [], loadingErrors = [];
  await (await import('../../addons/dcode-extras-2026-10/index.js')).default({
    registerOp: op => official.push(op), addCategory() {}, addMessages() {},
    log: message => { if (/failed:/i.test(message)) loadingErrors.push(message); },
  });
  if (loadingErrors.length) throw new Error('Official extension failed to load: ' + loadingErrors.join('; '));
  const sourceHashes = new Map();
  const rows = [];
  for (const [origin, operations] of [['main', OPS], ['official', official]]) {
    for (const op of operations) {
      const metadata = operationMetadata(op);
      // The lazy map names an import entry. Dependency registration can mean
      // that the operation is defined in a different file; do not conflate them.
      const importEntry = origin === 'main' && OP_FILE_MAP[op.id] ? 'src/core/' + OP_FILE_MAP[op.id].replace(/^\.\//, '') : null;
      if (importEntry && !sourceHashes.has(importEntry)) sourceHashes.set(importEntry, sha(await readFile(new URL(importEntry, root))));
      const fields = (op.fields || []).map(f => ({
        key: f.key, accepts: f.accepts || ['text'], required: f.required !== false,
        allowEmpty: f.allowEmpty !== false, mode: f.mode ?? null,
        fileImport: f.fileImport ?? null, mirrorParam: f.mirrorParam ?? null,
      }));
      const params = (op.params || []).map(p => ({ key: p.key, type: p.type || 'text', sensitive: p.sensitive === true,
        hidden: p.uiHidden === true, direction: p.dir ?? null,
        choices: p.options?.map(o => typeof o === 'object' ? o.value : o) ?? null,
      }));
      rows.push({
        id: op.id, origin, category: op.cat, family: op.family || null,
        importEntry, importEntrySha256: importEntry ? sourceHashes.get(importEntry) : null,
        directions: operationDirections(op), actionStatus: metadata.status,
        action: operationMetadataDeclaration(op), classificationTags: metadata.classificationTags,
        executionFingerprints: Object.fromEntries(operationDirections(op).map(d => [d, sha(Function.prototype.toString.call(op[d]))])),
        input: { acceptsBytes: op.acceptsBytes === true, fieldsMode: fields.length ? op.fieldsMode || 'joined' : null,
          fieldsJoin: fields.length && op.fieldsMode !== 'slots' ? op.fieldsJoin ?? '\n' : null, fields },
        params, ioPresentation: ioPresentationDeclaration(op),
        inputEditor: op.inputEditor ? structuredClone(op.inputEditor) : null,
        output: { fileDeclaration: op.producesFiles === true || op.fileOutput === true || op.outputs?.includes?.('files') === true,
          namedPorts: op.outputPorts ?? null, acceptance: 'unreviewed' },
        batchEnabled: BATCH_TASK_OPS.includes(op.id),
        education: { zh: !!(op.education?.zh || zh[op.id]), en: !!(op.education?.en || en[op.id]),
          englishFallback: !(op.education?.en || en[op.id]) && !!(op.education?.zh || zh[op.id]),
          zhExamples: (operationEducation(op, 'zh') || zh[op.id])?.examples?.length ?? 0,
          enExamples: (op.education?.en || en[op.id])?.examples?.length ?? 0 },
        nodeAcceptance: 'unreviewed',
      });
    }
  }
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Duplicate live operation ID');
  return {
    schemaVersion: 1, capturedAt: new Date().toISOString(),
    summary: { operations: rows.length, main: OPS.length, official: official.length,
      actionsDeclared: count(rows, r => r.actionStatus === 'declared'), actionsUnreviewed: count(rows, r => r.actionStatus === 'unreviewed'),
      conditionalActions: count(rows, r => r.action.actionDefault === 'unreviewed'),
      declaredConditionalModes: rows.filter(r => r.action.actionDefault === 'unreviewed').reduce((sum, r) => sum + r.action.actionModes.length, 0),
      namedInputs: count(rows, r => r.input.fields.length > 0), slotInputs: count(rows, r => r.input.fieldsMode === 'slots'),
      ioPresentationDeclared: count(rows, r => !!r.ioPresentation), batchEnabled: count(rows, r => r.batchEnabled),
      inputEditorsDeclared: count(rows, r => !!r.inputEditor),
      chineseEducationMissing: count(rows, r => !r.education.zh), englishEducationMissing: count(rows, r => !r.education.en),
    },
    limitation: 'Registration and effective education facts only. No algorithm inputs are executed; declarations do not certify correctness, UI, CSV equivalence, source-page parity or node readiness.',
    rows,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const result = await collectOperationInventory();
  const outAt = args.indexOf('--out');
  if (outAt >= 0) {
    if (!args[outAt + 1]) throw new Error('--out requires a JSON path');
    await writeFile(args[outAt + 1], JSON.stringify(result, null, 2) + '\n');
  }
  const compareAt = args.indexOf('--compare');
  if (compareAt >= 0) {
    const prior = JSON.parse(await readFile(args[compareAt + 1], 'utf8'));
    const oldRows = prior.rows ?? prior.operations ?? prior.ops;
    if (!Array.isArray(oldRows)) throw new Error('Comparison requires a rows/operations/ops inventory');
    const oldIds = new Set(oldRows.map(row => row.id)), newIds = new Set(result.rows.map(row => row.id));
    result.difference = { added: [...newIds].filter(id => !oldIds.has(id)), removed: [...oldIds].filter(id => !newIds.has(id)) };
    if (outAt >= 0) await writeFile(args[outAt + 1], JSON.stringify(result, null, 2) + '\n');
  }
  console.log(JSON.stringify({ ...result.summary, difference: result.difference, limitation: result.limitation }));
}
