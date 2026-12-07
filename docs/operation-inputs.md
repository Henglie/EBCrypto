# Operation inputs and products

An operation describes an action. Its data inputs, configuration parameters,
editor controls and output products have separate responsibilities. Semantic
tags do not supply a missing adapter or certify that a node can execute.

This document freezes the boundary that new editors must use. The current
invocation carrier is `src/core/inputContract.js`; file products use
`productResult.js`, and batch execution uses `batchTaskContract.js`. Existing
operations still need individual migration and consumer verification.

## Invocation carrier

An invocation names the operation, its actual execution direction, a primary
input, named fields and configuration. Preserve `encode`, `decode` and `run`
as execution identifiers, independently of the translated action label.

```js
{
  schemaVersion: 1,
  opId: 'diffTool',
  direction: 'run',
  inputKind: 'none',
  input: '',
  fields: {
    A: { kind: 'bytes', value: new Uint8Array([0, 255]), name: 'a.bin' },
    B: { kind: 'bytes', value: new Uint8Array([0, 254]), name: 'b.bin' }
  },
  params: { mode: 'byte' }
}
```

Named byte fields do not change an unused primary input into bytes. A primary
byte input must itself contain bytes. Adapters retain the supplied filename and
MIME type, copy the selected view's exact byte range, and reject sparse or
out-of-range byte arrays. A zero-length file and a missing file are different.

A file reference is `{ kind: 'file', value: 'relative/path.bin' }` backed by the
request's explicitly selected `files` entries. It is not a filesystem read or a
URL. `normalizeInput` resolves the selected bytes and rejects a missing,
ambiguous or invalid path. A control that advertises file references must pass
the selected-file collection through this same boundary.

CSV keeps named operands in `field.<key>`. A byte-capable slot additionally
offers `fieldKind.<key>` (`text`, `bytes`, or `file`) and
`fieldEncoding.<key>` (`hex`, `base64`, or `utf8` for bytes). Missing kind columns
retain the existing literal text route. A file value is a path in the explicitly
selected file collection, with an empty encoding cell. Each operand resolves
independently, preserves its filename, MIME and complete bytes, and distinguishes
an empty file from a missing file. A primary encoding never applies to other
fields. These columns describe the carrier; batch availability still requires
the operation's actual execution and result consumer to pass verification.

`normalizeInput(op, request)` normalizes the carrier;
`legacyInvocation(op, normalized)` selects the existing operation adapter.
Use both in acceptance tests. The latter rejects unsupported named fields;
passing carrier validation alone does not prove the operation consumes them.
Legacy joined fields currently require an empty text primary input and a
lossless, explicitly defined separator. Slot-based operations consume separate
values. Do not change one form into the other by inspecting parameter names.

An operation may provide the pure `inputToFields(text, params)` adapter when a
legacy combined text must populate its newer peer editors. The adapter returns
values keyed by the declared fields. The workbench uses this explicit conversion
for older drafts, incoming text links and text examples; an existing peer draft
takes precedence. Examples can also supply `run.fields` directly. This editing
adapter does not alter the old computational invocation or infer a separator for
unrelated operations.

## Ports, parameters and editing

Named output products use `outputPorts: { version: 1, ports: [...] }` beside the
operation descriptor. Each entry has a stable `key`, a `source` (`text`, `bytes`,
`json` or `status`) and a `format` (`text`, `bytes` or serialized `json`). An
optional `path` selects own properties in the JSON product; `directions` limits
the port to real execution entries. `optional: true` permits a missing product;
required products missing from successful execution are errors. Existing `out`
and `files` ports remain separate and cannot be overwritten by a declaration.

The node executor routes each declared output independently. JSON ports carry
JSON text, preserving the current explicit text/byte boundary. Status ports
carry an execution token (`ok`, `error`, `cancelled`, `timeout` or `skipped`). An
explicit status connection may observe a failed execution, while payload
descendants remain blocked and failures remain excluded from the cache. This
does not convert partial failure to success or automatically certify every op.

ZIP creation and extraction expose structured summaries separately from report
text and file products. Extraction also exposes per-entry records. No output
port is inferred from a parameter name, display string or translated report.

Products may include `warnings`, a dense array of string data properties. These
describe display limitations separately from output bytes, text and execution
status. Workbench, CLI/MCP and batch consumers preserve them; batch results and
JSON/CSV exports keep them separate from `text`, and both row and job output
budgets include their encoded size. A warning does not silently remove bytes or
turn an incomplete result into success.

Each proposed data port records its stable key, meaning, accepted types,
required/optional status, empty-value policy, multiplicity, sensitivity and
applicable directions or finite modes. Record its existing input channel and
the adapter that consumes it. The editor's DOM identifier is an implementation
detail, not the data port's identity.

Configuration controls remain configuration when they choose an algorithm,
format, size or behavior. A long value, a password input or file-import support
does not establish that a parameter is a peer data input. Message/signature,
two texts, two images and sets of files each require their own semantic review.
Multiple inputs belong to separate ports of one operation node; displaying
multiple ports does not require duplicating the operation or its execution.

An editor adapter preserves configuration for every control kind, including
explicit empty strings, `false` and zero. Apply defaults only to missing
properties. If a required port permits empty values, preserve an explicit empty
value; otherwise reject it. Reject unknown fields and conflicting legacy/new
sources instead of choosing whichever happens to be nonempty.

Draft conversion preserves approved configuration and file metadata while
respecting the existing secret-retention policy. It does not authorize storing
secret parameters or generated keys. Bind restoration to the operation,
direction and current editing generation. Late file reads and late editor
callbacks must not overwrite a newer input or another operation.

The current named-slot adapter, `objectInputContract.operationFieldInvocation`,
feeds the existing normalizer and legacy adapter. Its `fields[].fileImport`
policy controls file selection or dropping; manual text keeps the text channel.
The policy is `bytes`, `text` or `image`, or a finite public parameter mapping:

```js
fileImport: {
  parameter: 'mode',
  default: 'hash',
  choices: { hash: 'bytes', compare: 'text' }
}
```

The mapping names an existing nonsensitive select/bool parameter and supported
values. Invalid policies or modes are rejected; a password never selects a
file-import route. `bytes` preserves the complete file even if it looks like
UTF-8 or hexadecimal. `text` uses strict UTF-8 and retains the previous value on
failure. `image` verifies the image with the browser decoder and also retains
the existing route for valid encoded image text files. MIME alone does not
decide whether the input is valid. Byte fields retain name and MIME in drafts;
editing the text invalidates that old byte channel and file metadata.

Current consumers are the text/byte comparison, fuzzy-hash comparison and image
comparison fields. The helper's grid, symbol and list fixtures do not constitute
deployed game boards, image keyboards or complete node-port support.

## Grids, symbols and structured objects

Keep a grid as cells with a declared order, dimensions, domain and empty marker
until its operation-specific adapter serializes it. Concatenating cells is only
valid when the declared cell alphabet and parser make it unambiguous. For
example, `[1, 10]` and `[11, 0]` cannot both become `110`. A control must either
use a supported delimiter/structured representation or reject values the
current operation cannot represent. Extra `rows` properties on a request do
not create a structured consumer when the execution adapter ignores them.

Symbol editors likewise preserve symbol identity and boundaries. Image assets,
accessible labels, display glyphs and serialized tokens are separate fields.
Do not assume one displayed image equals one Unicode character. Arbitrarily
concatenated variable-length tokens can erase boundaries; an agreed mapping and
parser are required. Source images must retain their recorded provenance.

Lists, matrices, boards and other objects require declared parsers and actual
editors appropriate to the operation. A JSON string in a textarea is not proof
of a usable board. Preserve the existing text/script route through an explicit
adapter and test that both representations execute the same operation.

## Encoding ownership

Record one owner for each input and output representation: the operation or its
view adapter. Record the allowed encodings, defaults, applicable directions and
how legacy settings map to that owner. Do not decode or encode twice.

The invocation's text channel currently carries literal UTF-8 text. Raw bytes
use the byte channel; an operation's `inputEnc` or other format setting remains
explicit. A local capability such as Base32 may extend that operation's choices
only after the real adapter and conflict cases are verified. It does not change
the common view's defaults or claim every operation accepts that encoding.

`ioPresentation` version 1 records that ownership beside an operation. `input`
and `output` contain explicit `encode`, `decode` or `run` entries. Each entry
declares `owner` (`view` or `operation`) and `defaultView`. A view-owned entry
may map a public finite `parameter` through a complete `values` map and may
declare local `extraViews` (`base32` or `bits`). View-owned inputs require an
actual byte channel. An operation-owned entry keeps its named format parameter
and literal text; it must not declare extra byte views. Sensitive parameter
values, labels, arbitrary callbacks and text contents cannot select this policy.

```js
ioPresentation: {
  version: 1,
  input: {
    decode: { owner: 'view', defaultView: 'base64', parameter: 'outEnc',
      values: { base64: 'base64', hex: 'hex' }, extraViews: ['base32'] }
  },
  output: { decode: { owner: 'view', defaultView: 'text' } }
}
```

The encoding of an internal field (DNS labels, keys or a character gradient)
does not grant a view capability for the whole primary input or result. An
arbitrary-length algorithm bit sequence is also distinct from a byte view whose
bit length must be divisible by eight. Legacy operation parameters remain valid
for direct calls and recipes. Migration coverage must be declared per operation;
the shared presentation schema does not certify the entire registry.

Undeclared outputs initially preserve their authoritative text. Explicit byte
views use top-level bytes, or the bytes of exactly one file; multiple files need
an explicit payload selection and are not replaced by the first file. Local
extra views never become a global default for unrelated operations.

## Optional board editors

An operation can declare a pure-data `inputEditor` with `version: 1` and a
supported `kind`. The workbench loads its editor module only when that operation
opens. Editors call the existing computational channel; their presence does not
add a node port or certify recipe and CSV support.

`game-grid` declarations identify the game, supported sizes, named row fields,
serialization and optional public size parameter. `gameInputContract.js`
validates complete board shape and cell domains, preserves the distinction
between an empty tile and a missing value, and uses `normalizeInput` followed by
`legacyInvocation`. Sudoku values above nine use single-symbol A/B/C rows;
sliding puzzles use separated decimal integers. A board size selector owns its
size parameter, so the workbench hides the duplicate parameter control.

Before execution, editors must consume any programmatic carrier update in the
same task, without waiting for a MutationObserver. Invalid restored input must
block execution instead of reusing the preceding board.
Clearing, replacing a draft, changing operations and disposing a workbench must
invalidate the old editor state.

Repeated feedback is a sequence of records, rather than a grid of game cells.
The `feedback-history` editor uses `bullsCowsHistory.js` for decimal Bulls & Cows
records: a string guess and explicit nonnegative A/B counts. Leading zeros and
zero feedback remain data. Its add/remove controls share the existing text
carrier, preserve the old `guess:xAyB` notation, and reject malformed restored
text before execution. The editor's row and text limits do not change the
underlying operation's legacy API.

## Products and execution status

Keep result text, structured data, byte payloads and files separate from
execution status. Every file retains its name, MIME and complete bytes; a size
or preview URL cannot replace the payload supplied to a downstream consumer.
Display summaries may contain `size`, but must not put a number in a `bytes`
field or discard the authoritative product.

The batch result carries `text`, optional `bytes`, optional `json`, and `files`
independently. Top-level bytes retain the selected view's exact range, including
zero length. JSON data must be finite, plain, dense and free of accessors. Every
retained payload counts toward the output budget, and the Worker host rechecks
that accounting. JSON export serializes primary bytes as `{ encoding: 'hex',
value: '...' }` and retains structured JSON; downloadable files stay separate.
An explicit product status must be one of `ok`, `error`, `cancelled`, `timeout`
or `skipped`. A failed status without text is still a failed result. A Worker
cannot claim `ok` while supplying an error or omitted output.

Batch success uses `status: 'ok'`; error, cancellation, timeout and skipped tasks
are distinct terminal states. Use the execution host's failure path for these
states. The existing `taskFailure` and `normalizeTaskResult` define the batch
envelope and output-budget failures. A helper that only summarizes products
must not invent status from output text. Existing presentation heuristics still
require separate migration and are not a node execution contract.

`productStatus.productExecutionStatus` reads explicit product status for the
single-operation engine, normal workbench, CLI/MCP and node executor. Domain JSON
such as `{status: 'active'}` is not an execution envelope. Partial extraction
retains successfully produced files while reporting failure. The node executor
keeps those files available for download, does not cache the failed result, and
blocks dependent nodes; independent branches can continue. Run
`node tools/node_product_status_check.mjs` to verify that behavior.

CSV schemas come from the pure `batchCsvSchema.schemaForOp` helper used by both
interfaces. An operation may declare a `batchExample` with executable input and
configuration; templates never copy entered secrets. Enabling an operation for
batch execution still requires its actual Worker loader and product contract.

Future named output ports must identify their actual payload locations and
types, including multi-file selection. Do not generate stable port keys from a
translated heading or a guessed filename. A completed execution may produce a
valid empty value; an exception or incomplete output cannot be turned into an
empty success.

## Acceptance boundary

For each migrated operation verify the real editor, carrier, legacy adapter,
execution and product consumer together. Include peer texts and peer files,
empty versus missing, conflicting sources, invalid bytes, grid/symbol boundary
collisions, draft restoration and old calls. Test keyboard, touch, narrow
layout, errors, cancellation and delayed reads where applicable.

GUI, recipes, CSV, Worker, CLI/MCP and nodes must each record actual coverage.
A successful synthetic fixture or new descriptor does not establish that all
of those consumers are connected. Runtime declarations remain beside their
owning operation; review evidence stays outside product tags.
