# Operation metadata

Execution and semantics are separate. Operations still implement `encode`,
`decode` and/or `run`; saved recipes, CSV direction values and CLI/MCP requests
keep those identifiers. Labels never decide which function runs.

## Version 1 declaration

Declare metadata beside the operation descriptor or in a companion module owned
by that algorithm. Consumers use `operationMetadata.js`; they must not infer
action semantics from its name, description, category, function source or a parameter
named `key`. Do not maintain a second per-ID label map in UI code.

```js
register({
  id: 'example',
  metadataVersion: 1,
  actionKind: 'cipher',
  actionVerbs: { encode: 'encrypt', decode: 'decrypt' },
  tags: ['domain:cryptography', 'purpose:confidentiality'],
  // Existing category, parameters and execution functions follow.
});
```

| Axis | Source | Meaning |
| --- | --- | --- |
| Action kind | `actionKind` | codec, cipher, signature, proof, hash, derive, generate, analyze, identify, attack, compare or transform |
| Per-entry action | `actionVerbs` | An explicit semantic verb for every supported encode/decode/run entry |
| Categorical variants | `actionModes` | Non-overlapping exact conditions on existing select/bool settings, with verb/kind overrides |
| Classification/use | `tags` | Unique `domain:`, `purpose:`, `scope:`, `data:` or `math:` tokens; multiple axes may apply |
| Family/navigation | Existing `family`, `familyLabel`, `cat` | Related variants and navigation, independent of actions |
| Inputs and parameters | Existing `fields`, `fieldsMode`, `params`, `acceptsBytes`, `io` | Data and current adapters, not inferred from action labels |
| Outputs/status | Existing product-result and batch-task contracts | Payloads/files remain separate from failure/cancel/timeout status |

The allowed action vocabulary lives in `ACTION_VERBS`. A category may contain
unrelated actions; a signature family may contain an unsigned inspection tool.
Such an entry needs truthful per-entry verbs rather than inheriting a claim that
it signs or verifies. One-way operations declare only their implemented entries.

Use `calculate` for a numeric calculation, `split` and `recover` for secret-sharing
operations, `embed` and `extract` for carrier operations, and `simulate` for an
implemented simulation. These describe the user's action; embedding data does
not by itself certify encryption. An encrypted carrier operation declares its
encryption/decryption actions; optional payload encryption needs an explicit
mode contract instead of inspecting a password to choose labels. A tool that
only explains a method must not
claim to execute it. If explanatory, simulated and real execution paths depend
on free text or secret material, do not invent categorical modes from those
values. Record the unresolved semantics until an explicit, compatible mode
contract is available.

Proof systems use `actionKind: 'proof'` with `prove` and `verify` actions. A
signature, commitment, hash, polynomial argument or framework is not automatically
a zero-knowledge proof. The public statement and proof are distinct inputs;
secret witnesses belong only to the prover and must not be required by verification.

Mode declarations must refer to existing finite select/bool choices, cannot read
sensitive parameters and cannot overlap. Defaults come from the existing
parameter descriptor. Unknown values do not create new executable directions.
No runtime callback or user content is serialized into this declaration.

For a legacy automatic path whose action depends on input content, declare
`actionDefault: 'unreviewed'` instead of base `actionKind` / `actionVerbs`.
This explicit opt-in requires a nonempty `actionModes` array, and every mode
must provide its own `actionKind` and verbs for **all** executable directions.
Only an exact match on public finite settings is reviewed. An unmatched setting,
including the legacy `auto` choice, stays `unreviewed` with null action semantics;
it does not inherit a guessed encryption, analysis or conversion label.

```js
metadataVersion: 1,
actionDefault: 'unreviewed',
actionModes: [
  { when: { protection: 'plain' }, actionKind: 'transform',
    verbs: { encode: 'embed', decode: 'extract' } },
  { when: { protection: 'encrypted' }, actionKind: 'cipher',
    verbs: { encode: 'encrypt', decode: 'decrypt' } },
],
```

The operation separately declares the public `protection` parameter and enforces
its execution policy. The metadata resolver never reads a password or payload
to pick the mode. An operation with an automatic default is still counted as
unreviewed at that default; reviewed explicit modes are reported separately.
Keeping this distinction prevents partial migration from appearing as full
operation coverage. Run `node tools/operation_action_modes_check.mjs` when
changing this boundary, in addition to the registry and consumer checks.

Registry validation rejects malformed declarations before registering an
operation. Lazy stubs carry the same declaration, supported direction names and
only the categorical parameter definitions needed for mode resolution. A stub
does not acquire executable functions. Loading the real implementation must
preserve its metadata and registry position.

## Migration and review

Missing action metadata is `unreviewed`, with `actionKind: null` and null verbs.
Existing UI wording remains for compatibility; it is not evidence that the
operation is a codec or that its semantics were reviewed. Existing `cryptoTags`
are exposed alongside new tags without changing their classification behavior.
Explicit v1 declarations are validated independently from missing legacy ones.

Every migrated entry needs source evidence, current ID and direction checks,
mode/negative cases and consumer verification. Coverage reports list declared,
unreviewed and changed/retired IDs separately and preserve the whole inventory.
Historical candidate counts cannot be added together without ID reconciliation.

This contract does not turn every operation into a complete node automatically.
The [input and product boundary](operation-inputs.md) defines the carrier and
acceptance requirements for editor and port adapters.
Equal-rank inputs need separate named ports with actual adapters; configuration
parameters are not promoted merely because they are long. Files, multiple files,
text and structured outputs need explicit product contracts and real consumption
tests. Existing input/result contracts remain authoritative while those port
declarations are audited; declaring an action must not claim port readiness.

## Classification views and search

`operationMetadata(op, params).classificationTags` and `operationTags(op, params)`
produce the same derived classification: `category:<id>`, `family:<id>` when
present, `action:<kind>` and each resolved `verb:<verb>` only when action metadata has been declared, followed by
the existing curated `cryptoTags` and descriptor `tags`. The raw `tags` field and
the declared/unreviewed action status retain their existing meaning. Category
membership does not certify action semantics, inputs, outputs or node readiness.
The category, family, action and verb prefixes are derived axes; author changes in
their owning fields instead of duplicating them inside `tags`.

The workbench and all-operations cards display this common view. Search accepts
`#category:classic`, `#math:lattice` and other canonical tokens as exact filters.
Human tag labels can be matched partially, and multiple tags use AND. Ordinary
words retain the existing name/description/alias search. Filtering `#action:cipher`
shows only explicitly declared cipher entries, not all legacy candidates awaiting
review. Action-mode changes update the displayed tag without changing execution
tokens or the input editor. CLI/MCP schemas expose the derived classification
through the same semantics object, without translated labels or parameter values.

`scope:education` or `scope:simulation` explicitly places an operation in the
final built-in `teaching` category during both lazy seeding and real registration. Domain
and mathematical tags remain intact. Extension operations stay in their extension
categories even when educational tags are present; mentions of education in a
name or description do not trigger it. New extension
categories follow teaching in the extension section. This is category organization and
does not merge implementations, change IDs or invent action declarations.

GUI and recipes translate the resolved verb; CSV retains execution tokens and
shows their meaning separately. MCP/CLI schemas expose the same declaration and
resolved default semantics. Algorithm modules remain usable without UI, locale
tables, display fonts or an application backend.

Run `node tools/operation_metadata_check.mjs` after changing declarations or lazy
metadata. New operations must declare their actual action semantics; legacy
entries are migrated only with recorded evidence. An unreviewed count is an
explicit remaining audit scope, not a silent success category.

Use `node tools/operation_inventory.mjs --out inventory.json` to collect the
current built-in and official-extension inventory together. `--compare` accepts
a previous inventory or audit ledger and reports added and retired IDs. The
report separates action declarations, named inputs, representation ownership,
batch rollout, language coverage and unreviewed output/node adapters. Its lazy
import entry is not necessarily the file that defines an operation: dependency
registration must be traced before editing a declaration.

Per-operation review assignments and evidence use the separate
[audit governance contract](operation-audits.md). Workflow state does not enter
runtime tags or make an unreviewed input/output adapter ready for node execution.
