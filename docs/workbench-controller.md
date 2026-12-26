# Workbench execution controller

`src/engine/workbenchController.js` owns automatic execution timing for all UI renderers. It has no DOM, UI, storage-global or algorithm dependency. Hosts supply the operation declaration, current input size, execution/cancellation callbacks and a `PlatformAdapter` for preferences.

## Contract

- `createExecutionPreference(platform)` reads/writes only the boolean preference `workbench.autoRun` in the `preferences` scope. Default: enabled. No input, parameters or output enter preference storage. A late initial read cannot overwrite a user change. Failed writes are exposed through `onError`.
- `createWorkbenchController(options)` exposes `changed()`, `flush()`, `cancel()`, `compositionStart()`, `compositionEnd()`, `setAutomatic(boolean)`, `dispose()` and `getState()`.
- `changed()` invalidates existing execution immediately, then schedules the latest input after **150 ms**. Composition suppresses scheduling until `compositionEnd()`. Explicit Run calls `flush()` to discard the pending timer and executes immediately through the host's existing runner.
- Automatic eligibility uses declarations, never names/descriptions: `autoRun:false`, explicit/lazy/Worker-only operations, bridge/local scope, reference-only pages, random output, custom implementations and operations without a main/field input remain manual. Hosts can declare a measured slow operation with `slow:true`.
- A host context requiring online consent remains manual, including online certificate queries and an armed remote random source. Automatic editing never opens repeated network consent prompts.
- Automatic input budget: **131,072 units**, the larger of text length and raw-byte length, including field values and string parameters. Larger inputs remain manual. An automatic execution exceeding **100 ms** suspends subsequent automatic execution for that controller; explicit execution remains available. These are scheduling budgets, not algorithm limits.
- Every edit, composition start, manual flush, cancel and disposal increments the revision. Timer callbacks check revision and host ownership again. Hosts must also invalidate asynchronous result ownership immediately via `invalidate()`; cancellation is delegated to the current host runner, never inferred from animation timing.
- `run()` may return a Promise. Rejections reach `onError`; disposed/stale runs cannot update controller state. UI result publication must independently check its run revision and mounted view.
- Status is one of `idle`, `scheduled`, `running`, `manual`, `composing`, `cancelled`, `error`, `disposed`. `reason` identifies the manual guard; it is not localized copy.

## Rendering

Both official shells expose the same `data-ui-role="Toggle"` / `data-ui-slot="automatic-execution"` checkbox. The default shell uses its existing shared switch; the minimal shell uses the browser checkbox. Input/output editors expose `TextArea` roles and `input`/`output` slots. Chinese/English copy comes from i18n.

View teardown must call `dispose()`. Input events with `isComposing` do not run partial IME text. No execution is triggered by loading/restoring a draft alone.

## Timing verification

Compare five interleaved samples per shell/source on the same Edge instance, 1440×1000, fresh context for each sample, Service Worker blocked, optional host services unchanged. Read-only Git HEAD UI file overrides share the current non-UI dependencies, so this isolates the UI increment rather than claiming a complete historical release comparison. Record navigation→mounted input/output for first navigation and refresh, explicit first decode, and current Live Bake separately. Acceptance before measurement: readiness/explicit-run p95 ≤ baseline p95 × 1.20 + 50 ms; Live Bake p95 ≤ 400 ms. Keep raw samples and source hashes; sample count is insufficient for a broad device-performance claim.

## Disclosure and recipe handoff

`workbenchPresentation.js` owns shared presentation decisions. Advanced I/O, tags, random-source controls, custom implementation, batch execution and report actions remain reachable inside the `advanced-settings` disclosure. Parameter placement is explicit: `isAdvancedParameter()` respects `presentation: 'advanced'` and the reviewed Base64 parameter list; undeclared parameters remain visible. This does not infer importance from names, labels or values.

Education uses the `education` disclosure and a shared boolean `workbench.educationExpanded` preference. Default: collapsed. Writes are serialized; a late initial read cannot overwrite a user action. Input and parameters never enter this preference.

`stageOperationRecipe()` makes a detached in-memory copy of the current operation, direction, parameters and original input. Structured fields pass through the existing input contract and fail if their legacy adapter cannot preserve them. Binary inputs are copied only for declared byte consumers; `textTransit` decode keeps its textual channel. `takeOperationRecipe()` consumes the payload once. Both recipe renderers replace the chain with this first step and keep execution manual. Existing recipe draft storage continues to apply its sensitive-data policy.

`applicationController.js` provides the common fourteen-route parser, retaining aliases and query bytes after the first `?`. Renderers still own their lifecycle and domain controllers; route parsing alone does not complete application-layer extraction. The minimal operation renderer checks route ownership after lazy loading and before publication, disposes execution subscriptions on navigation/pagehide, and remounts on persisted pageshow.

Desktop navigation reserves its expanded track when collapsed so the workspace geometry stays stable. Mobile layout remains responsive. Verification covers both official shells, keyboard disclosures, text/binary handoff, stale loading, LTR/RTL, reduced motion and 390px overflow; full-site visual sign-off remains separate.
