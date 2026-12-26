# UI adapter contract v1

Status: frozen interface aligned with root `DESIGN.md` (`FROZEN · 2026-12-25`) for incremental adoption. Executable runtime validators, token descriptors, boot-appearance validation, and platform adapters live in `src/engine/uiAdapterContract.js` and `src/engine/platformAdapter.js`. The current default and minimal renderers remain operational; this document does not assert that all views have migrated.

## Alignment with frozen `DESIGN.md`

Renderers implementing the official baseline UI follow root `DESIGN.md` (`Operate` tool-workbench mode):
- **Single depth strategy**: borderless tonal layering (no nested 1px box-in-box borders; borders restricted to the 4 allowlisted cases).
- **Editor/input focus rule**: zero top `2px` / `border-t-2` accent bar; distinguish focus with subtle whole-field background deepening via `--field-focus-bg` (light `#f5f1ec` / dark `#2e2a28`). Buttons, switches, and links retain keyboard `:focus-visible` outlines.
- **Spacing & radii**: strict `4px` spacing scale (`--gap-micro: 4px`, `--gap-control: 8px`, `--gap-group: 16px`, `--gap-section: 24px`, `--pad-card: 20px`) and concentric radii (`--r-sm: 6px`, `--r-md: 8px`, `--r-lg: 12px`, `--r-xl: 16px`, `--r-full: 9999px`).
- **Density, contrast, motion, icons**: three density tiers (`compact` / `standard` / `comfortable`, `±4px` steps), WCAG AA+ contrast (`>= 4.5:1` text/controls, `>= 3.0:1` focus), sole app-controlled `html.reduce-motion` reduced-motion source, and monochrome Material Symbols Rounded inline SVG (zero colored emoji).

## Separation and ownership

Controllers own application state, validation, actions, cancellation and result ownership. Renderers own controls, layout, focus, pointer handling and animations. Platform adapters own host I/O. Calculation modules do not discover UI services through globals.

The independent axes are:

- `PlatformAdapter`: browser, desktop or native host services.
- `UiRendererAdapter`: L1 controls/tokens or L2 whole-shell rendering.

Adapters use `contractVersion: 1`. Missing required methods reject mounting with `UI_CAPABILITY_MISSING`; unsupported optional features advertise `false` and degrade as specified below. Unknown optional fields are ignored. A higher major contract version is rejected with `UI_CONTRACT_VERSION`; optional minor additions must not change existing behavior.

## Common component envelope

```ts
interface ControlSpec {
  id: string;                 // Stable within one view instance; no secrets.
  kind: string;               // One of the standard names below.
  label: string;              // Already localized plain text.
  description?: string;
  disabled?: boolean;
  busy?: boolean;
  invalid?: boolean;
  error?: string;
  value?: unknown;
  slots?: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}
interface ControlEvent {
  type: 'activate' | 'input' | 'change' | 'commit' | 'cancel' | 'dismiss';
  id: string;
  value?: unknown;
  origin: 'keyboard' | 'pointer' | 'program';
}
interface ControlHandle {
  update(spec: ControlSpec): void;
  focus(): boolean;
  dispose(): void;
}
```

`update()` is idempotent and preserves focus, selection and IME composition unless the focused control is removed. Programmatic value updates do not emit user `input` events. Dispose removes listeners/animations and is idempotent. A disabled control cannot activate; busy actions reject repeated activation while still exposing cancellation where supported. Native HTML validation remains authoritative where applicable.

For DOM renderers the control root has `data-ui-role="<kebab-case kind>"`, `data-ui-id="<id>"`; named children use `data-ui-slot="<slot>"`. These hooks identify semantics, not visuals. Repeated items use `data-ui-item-id`, never displayed text or array position as identity. Native hosts expose equivalent identifiers through accessibility/test adapters. New conformance tests locate by accessible role/name and these identifiers, never CSS skin classes.

### Tier A: standard controls

| Kind / role hook | Semantics and keyboard | State / required slots |
|---|---|---|
| `Button` / `button` | Native button; Enter/Space activate | label, optional leading/trailing icon |
| `IconButton` / `icon-button` | Button with explicit accessible name | icon; label may be visually hidden |
| `Toggle` / `toggle` | `switch`, Space toggles | boolean value → `aria-checked` |
| `Checkbox` / `checkbox` | Native checkbox; Space toggles | boolean or mixed; `aria-checked` |
| `Segmented` / `segmented` | Exclusive values: radiogroup; arrows/Home/End select | keyed options, one selected value |
| `Tabs` / `tabs` | tablist/tab/tabpanel; arrows/Home/End focus, Enter/Space select | selected tab, controlled panel ID; manual activation default |
| `Select` / `select` | Native select preferred; custom combobox follows APG | keyed options; closed value and popup |
| `Slider` / `slider` | Native range; arrows, PageUp/Down, Home/End | finite min/max/step/value; optional unit |
| `NumberInput` / `number-input` | Native number/spinbutton; browser validity preserved | min/max/step/unit, input, optional decrement/increment |
| `TextInput` / `text-input` | Native text input; IME/selection intact | input, optional leading/trailing actions |
| `TextArea` / `text-area` | Native multiline input | input, optional toolbar/status |
| `SearchBox` / `search-box` | searchbox; Escape clears first, then closes results | input, clear, optional results/listbox |
| `Dialog` / `dialog` | dialog; modal focus trap, Escape requests cancel | title, body, actions; restore trigger focus |
| `Drawer` / `drawer` | Modal: dialog; persistent: complementary/navigation | body, optional title/close; explicit modal flag |
| `PopoverMenu` / `popover-menu` | menu/menuitem; arrows/Home/End, Escape closes | anchor, keyed items; restore anchor focus |
| `Toast` / `toast` | status `aria-live=polite`; alert only for urgent errors | message, optional action/dismiss; no focus stealing |
| `Badge` / `badge` | Text annotation, no fabricated ARIA badge role | text; live announcements only on declared updates |
| `Card` / `card` | group/article where meaningful, no synthetic card role | header/body/footer; interactive action is a real button/link |
| `Disclosure` / `disclosure` | details/summary or button + region | trigger `aria-expanded`, controlled content |
| `SplitPane` / `split-pane` | Focusable separator; arrows resize, Home/End bounds | first/second/divider; orientation, min/max/current ratio |
| `TreeNav` / `tree-nav` | tree/treeitem; arrows traverse/expand, Home/End | keyed nodes; expanded/selected states; roving tabindex |
| `DataTable` / `data-table` | Native table; grid only if cells are interactive | caption/head/body; sort buttons expose `aria-sort` |
| `Progress` / `progress` | progress/progressbar; no keyboard input | value/min/max or indeterminate, label/status |

Native select popup rendering, native number invalid states and native text editing remain platform-owned. Do not replace them with hidden invalid controls merely to satisfy appearance tests. RTL uses logical layout and keeps numeric/code byte order explicit. Reduced motion is supplied by application preference, not inferred independently by each plugin.

### Tier B: rich slots with fallbacks

- `CodeEditor` / `code-editor`: value/change, selection, readOnly, language, diagnostics, focus. Fallback is a native textarea with the same value and save/test actions. Minimal official UI always uses textarea. Never persist secret values or execute editing text automatically.
- `MathView` / `math-view`: source TeX and plain-text alternative; display/inline mode and parse errors. Without a math renderer show the explicit plain text alternative, not a success-looking empty box. No raw HTML evaluation.
- `Icon` / `icon`: semantic icon name, optional accessible label and decorative flag. UI selects graphics; fallback is a monochrome geometric/text symbol. Decorative graphics are hidden from accessibility; controls retain their own name. No font/class-name dependency in controller data.

### Tier C: domain canvases

All canvas cores accept immutable geometry/state snapshots and return commands plus hit-test/action IDs; no DOM, CSS selectors, fonts, storage or animation globals. Rendering adapters consume the same commands on Canvas, SVG or native drawing surfaces. Pointer positions are transformed to logical coordinates before core hit-testing; zoom/pan do not mutate source bytes.

| Kind / role hook | Required state and commands | Accessible fallback |
|---|---|---|
| `ImageCanvasViewport` / `image-canvas-viewport` | image handle, pixel dimensions, viewport transform, selection; image/rect/line/text commands | image alternative + labeled zoom/pan/selection inputs and export action |
| `NodeGraphCanvas` / `node-graph-canvas` | stable node/edge IDs, ports, selection, viewport; node/port/path commands | navigable node/edge list with connect/disconnect/move actions |
| `SymbolGridPad` / `symbol-grid-pad` | keyed cells and source asset handles, grid shape, active input direction/buffer | keyboard-accessible button/grid list with original symbol labels |
| `HexGridView` / `hex-grid-view` | byte handle, offset, bounded visible range, selection, columns | offset-addressed text/table and keyboard navigation; no whole-file DOM expansion |

Semantic paint tokens are `surface`, `surfaceAlternate`, `foreground`, `foregroundMuted`, `accent`, `selection`, `selectionText`, `border`, `focus`, `danger`, `warning`, `success`; fonts are `body`, `code`, `symbol`; measures are `borderWidth`, `focusWidth`, `gridGap`, `lineHeight`. Core commands reference token names, never platform color strings or a particular skin. Missing optional tokens fall back to the corresponding foreground/surface; contrast remains renderer responsibility. No algorithm behavior may depend on a visual token.

Canonical cross-shell design token roles (`DESIGN_TOKEN_ROLES` in `src/engine/uiAdapterContract.js`): `bg`, `surface`, `surface1`, `fieldFocusBg` (`--field-focus-bg`, light `#f5f1ec` / dark `#2e2a28`), `sunken`, `overlay`, `hover`, `active`, `accent`, `onAccent`, `accentSubtle`, `onAccentSubtle`, `fg`, `fgMuted`, `fgSubtle`, `success`, `warning`, `danger`, `info`, plus spacing (`gapMicro`, `gapControl`, `gapGroup`, `gapSection`, `padCard`), concentric radii (`rSm`, `rMd`, `rLg`, `rXl`, `rFull`), and density heights (`ctrlHSm`, `ctrlHMd`, `ctrlHLg`, `tableRowH`).

## Nonconflicting extensions

Extensions use `ext.<plugin-id>.<capability>`; plugin IDs match `[a-z0-9]+(?:-[a-z0-9]+)*`. An extension value must be JSON-compatible, bounded data, never executable code or a selector. Standard names cannot be overwritten. Unknown extensions are ignored without failing rendering. Mandatory behavior belongs in negotiated standard capabilities, not an extension that another UI could silently ignore.

Examples:
- `ext.ely-tg.liquidSwitch`, `ext.ely-tg.segmentedSpring`, `ext.ely-tg.density`, `ext.ely-tg.highContrast`, `ext.ely-tg.squircle`
- `ext.tg-m3.spring`, `ext.tg-m3.density`

Their absence cannot remove actions, consent, cancellation, secret handling or accessible labels.

## PlatformAdapter

```ts
interface PlatformAdapter {
  contractVersion: 1;
  capabilities: Record<string, boolean>;
  storage: {
    read(scope: 'preferences' | 'drafts', key: string): Promise<unknown>;
    write(scope: 'preferences' | 'drafts', key: string, value: unknown): Promise<void>;
    remove(scope: 'preferences' | 'drafts', key: string): Promise<void>;
  };
  files: {
    open(request: unknown): Promise<unknown | null>; // null = user cancelled
    save(artifact: unknown): Promise<boolean>;
  };
  clipboard: { readText(): Promise<string>; writeText(text: string): Promise<void> };
  route: { read(): string; navigate(route: string): void; subscribe(fn: (route: string) => void): () => void };
  tasks: { start(request: unknown): { result: Promise<unknown>; cancel(): void } };
  consent: {
    network(request: { url: string; outboundSummary: string; risk: string }): Promise<boolean>;
    mainThread(message: string): Promise<boolean>;
  };
  environment: { inspect(): Promise<unknown> };
}
```

`storage.write` is behind the headless secret policy: sanitize/reject before calling the adapter; adapters cannot grant an exception. No automatic key/password/seed persistence or history. File handles and clipboard reads require explicit user actions. All cancellation outcomes are explicit; missing consent capability denies online requests. Environment inspection is read-only and local. Network consent includes target and outbound fields before sending; cancellation sends no bytes. Tasks expose real cancellation or explicitly report unsupported cancellation before starting.

Callbacks and host handles are invocation-local: never serialize them into operation params, reports, recipes, Worker messages or persisted settings. Errors expose stable codes (`UI_CAPABILITY_MISSING`, `UI_CONTRACT_VERSION`, `UI_CANCELLED`, `UI_HOST_ERROR`) and plain-text messages; late completions are rejected by controller view/task generation IDs.

The existing custom execution client adopts an invocation-local second argument:

```js
runCustomWithTimeout(request, {
  translate: (key) => localizedText,
  onWarning: (message) => showVisibleWarning(message),
  confirmMainThread: async (message) => userAccepted,
});
```

Worker execution receives only the original cloneable request. If Worker fallback occurs, warning is delivered before confirmation/execution; throwing/rejected confirmation cancels. Headless callers may omit callbacks and receive the bilingual warning in the result. Official browser shells supply confirmation explicitly. No hidden translation/toast lookup is performed by the client.

Additional zero-global core host boundaries (MT874 closure):
- `src/core/registry.js`: `setParamLabelTranslator(fn)` / `getParamLabelTranslator()` replaces `window.__ebctfT` for dynamic `labelKey` resolution.
- `src/core/limitGuard.js`: `getLimitContext()`, `setLimitConfirmHandler(fn)`, and `withLimitContext(params, fn, host)` replace `globalThis.__ebctfLimitParams` and `globalThis.confirm`. An explicit own property `host.confirmLimit` (including `null`) overrides the default handler for that invocation so Worker fallbacks never double-prompt.
- `src/core/opRunClient.js`: `runOpOffThread(opId, input, params, opts, host)` accepts invocation-local `{ translate, confirmLimit, confirmTimeout }`, supporting synchronous or asynchronous `Promise<boolean>` confirmations; host callbacks are snapshotted per call and never enter `params` or `worker.postMessage(...)`. Missing `confirmLimit` rejects with `EBCTF_LIMIT_CONFIRM`; declined or throwing `confirmLimit` rejects with `EBCTF_LIMIT_CANCEL`. Missing `confirmTimeout` does not force-cancel sibling Worker tasks.

## UiRendererAdapter

```ts
interface UiRendererAdapter {
  contractVersion: 1;
  level: 'controls' | 'shell';
  capabilities: Record<string, boolean>;
  mount(context: { platform: PlatformAdapter; dispatch: (event: ControlEvent) => void }): Promise<void>;
  createControl?(spec: ControlSpec): ControlHandle; // required for L1
  renderView?(snapshot: unknown): void;           // required for L2
  updatePreferences(preferences: unknown): void;
  dispose(): Promise<void>;
}
```

L1 receives the host's view structure and supplies controls/tokens. L2 receives view snapshots/action contracts and controls the whole information layout. Neither receives permission to bypass secret-policy, network consent, execution budgets or task ownership. Renderer failure restores a trusted official shell with the current sanitized view snapshot; it does not replay pending operations. Trusted official and local third-party import rules follow the plugin-host protocol; this interface alone is not a sandbox.

## Unified boot appearance protocol

The future unified entry may embed a **strictly less than 2,048 UTF-8 bytes** HTML+CSS skeleton, zero imports/fonts/network/JavaScript dependencies. Only bounded, validated appearance data is read before renderer mount:

```json
{"version":1,"pluginId":"official-default","mode":"light","surface":"#faf7f3","foreground":"#181613","accent":"#8f3d33","label":"Loading","indicator":"bar"}
```

Dark baseline neutral appearance:

```json
{"version":1,"pluginId":"official-default","mode":"dark","surface":"#1e1c1b","foreground":"#f3f0ed","accent":"#f0b3a7","label":"Loading","indicator":"bar"}
```

Allowed fields: version 1; plugin ID ≤64 ASCII characters; mode `light|dark|system`; opaque `#RRGGBB` colors; plain-text label ≤80 Unicode code points; indicator `none|bar|dots`. Unknown fields are ignored. Reject URLs, HTML, SVG, script, arbitrary CSS, font references, long values and non-finite numbers; failed validation uses official neutral appearance (`DEFAULT_BOOT_APPEARANCE_LIGHT` / `DEFAULT_BOOT_APPEARANCE_DARK`). Saved appearance contains no input, output, filename, key, endpoint or task state. Third-party appearance becomes eligible only after explicit plugin trust confirmation.

The loading skeleton is hidden when the mounted renderer reports `interactive`, not after a timer. Metrics are separate monotonic marks:

1. `boot:skeleton-painted` — visible loading content, never reported as readiness.
2. `boot:renderer-mounted` — adapter mounted, controls may still be loading.
3. `boot:interactive` — input accepts typing, tool navigation and execution dispatch work, sanitized draft restoration is applied.
4. `boot:first-result` — first explicit operation produced its current task result.

Failure shows a plain-text status and retry/official-shell recovery action, without marking interactive. A skeleton cannot hide a stalled migration, skipped draft restoration, failed resources or obsolete output. Current entrypoints are unchanged until the plugin-host integration adopts this protocol.

## Acceptance boundaries

Sources: WAI-ARIA 1.2 <https://www.w3.org/TR/wai-aria-1.2/>, ARIA APG <https://www.w3.org/WAI/ARIA/apg/patterns/>, native HTML controls <https://html.spec.whatwg.org/multipage/form-elements.html>.

Incremental changes verify invocation-local callbacks, no hidden UI-global reads, native fallback behavior and existing dual-shell functionality. Complete migration additionally requires all route controllers, Tier C implementations, platform adapters, L1/L2 plugin discovery and UI-independent cross-shell conformance; this document does not substitute for those executable proofs.
