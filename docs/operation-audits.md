# Operation audit governance

An audit ledger joins work by canonical operation ID and review axis. Runtime
classification continues to come from `operationMetadata` and `operationTags`.
Review state never becomes an algorithm tag or a runtime dependency.

Each operation has one active owner for an axis. Earlier reports and overlapping
scopes remain supporting evidence. When two old IDs become aliases of one
operation, preserve both original IDs, execution directions and test cases while
assigning one owner. A missing scope goes to the axis coordinator as
`needs-scope`; it is not a passing review.

The axes distinguish action semantics, input and output contracts, encoding
controls, CSV compatibility, educational content and markup, source-page input
parity, security, boundaries, performance and manual entries. Source URLs, images,
curves, standards, model assets and GUI instances retain their own identities.
A source page is not necessarily one operation. A category label does not prove
node ports, inverse actions or batch compatibility.

Use the ledger to obtain the exact active subset before editing. Read the
original frozen scope and previous receipts, then report every assigned item,
including failures and exclusions. Attach the source revision and digest,
affected consumers, expected results and reproducible evidence. Never infer
semantics from a key parameter or an operation name.

Schema version 1 contains:

| Field | Meaning |
|---|---|
| `operations` | Current core and official-extension inventory with product tags |
| `cards` | All work items, original scopes, canonical mappings and source references |
| `axes` | Review dimensions, coordinator and required inventory coverage |
| `assignments` | Unique operation/axis owner and separate review stages |
| `sources` | Repository-relative paths and SHA-256 digests |
| `receipts` | Scoped evidence, candidate, integration or independent-review records |
| `cardUniverseSource` | Independently collected work-item inventory used to detect omissions |
| `policySource` | Frozen review axes, coverage and coordinator rules |

Each assignment stores `evidence`, `candidate`, `integration` and `independent`
receipt lists separately. `verified` requires both integrated behavior and
independent evidence for that exact operation and axis. Existing work-item status
or a source-file match does not automatically pass an operation review. Receipts
identify their author and bind to a distinct JSON execution record; independent
review must have a different author and evidence source from integration and
candidate implementation. Results are explicitly `PASS`, `FAIL`, `BLOCKED` or
`UNTESTED`; only passing integration and independent records support `verified`. These
checks detect inconsistent records; maintainers must still inspect the evidence
and establish the reviewers' actual independence. Current
facts such as a declared action or membership in the CSV allowlist are inventory
observations, not proof of all consumers.

Private task inventories and historical receipts stay outside the public product
and offline assets. The generic checker can validate a local ledger:

```sh
node tools/operation_audit_check.mjs path/to/ledger.json
```

It checks live inventory and tags, original identities and aliases, source
digests, work-item preservation, unique ownership, complete required assignments
and the evidence needed for completion. It imports registration metadata but does
not run algorithm inputs. A passing governance check certifies the ledger's
integrity only. Algorithms and consumer adapters still require their own tests.
