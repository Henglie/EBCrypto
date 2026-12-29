# EBCrypto UI Plugin SDK Manual (v1)

> **Self-Contained Authoring Specification** — Any developer or independent agent can build a fully compliant L1 or L2 UI plugin for EBCrypto using **only this manual**, without reading `src/core/`, `src/ui/`, or `src/ui-minimal/`.

---

## 1. Architecture & Guarantees

EBCrypto strictly separates computation, application state, and visual rendering:

- **Headless Engine & 14-Route Controllers (`src/engine/index.js`)**: Zero DOM, zero `window`, zero `localStorage`. Exposes `createToolboxEngine()`, `createBrowserPlatformAdapter()`, `createMemoryPlatformAdapter()`, and `createAppControllers({ engine, platform })`.
- **UI Plugin Host (`src/plugin/uiPluginHost.js`)**: Manages trust tiers, manifest validation, local offline import (with mandatory user risk confirmation), persistent reload shell switching, Unified Boot Splash (`< 2048 B`), and automatic fail-safe fallback to `official-tg-m3`.
- **Zero-Outbound & `secretPolicy` Boundary**: UI plugins run 100% locally offline. Remote URL imports (`http://`, `https://`, `//`, `@import url(http...)`) are rejected fail-closed. Sensitive keys/passwords/outputs remain governed by the host's `secretPolicy`.

### Trust Tiers
| Tier | Meaning | High-Security / Classified Use |
|---|---|---|
| `official-builtin` | Official Default (`official-tg-m3`) & Minimal Native (`official-minimal`) | **Recommended** |
| `official-example` | Official bundled creative examples (`gpui-geek-dark`, `go-command-shell`) | General use |
| `third-party-local` | User-imported local offline plugin bundle | Requires explicit risk confirmation dialog |

---

## 2. Two Plugin Levels

### Level 1 (`level: "L1"`) — Control + Token Skin Adapter
- **Zero business logic required.** Runs inside `index.html` and styles all 14 routes and 1,600+ operations via standard CSS tokens and `data-ui-role` / `data-ui-slot` selectors.
- Required manifest fields: `id` (`[a-z0-9-]{2,48}`), `name`, `version`, `level: "L1"`, `tokens`, `controls`, `css`, `bootAppearance`, `mount(ctx)`, `unmount()`.

### Level 2 (`level: "L2"`) — Full-Shell Paradigm Renderer
- Owns the entire DOM layout inside `ui-shell.html` (e.g., command-palette, TUI, tiling IDE, Go geometric layout) while delegating **100% of business state** to `createAppControllers({ engine, platform })`.
- Required manifest fields: `id`, `name`, `version`, `level: "L2"`, `bootAppearance`, `mountShell({ root, controllers, engine, platform, uiHost })`, `unmount()`.

---

## 3. Standard Style-Agnostic Control & Slot Contract

Conforming UIs expose standard WAI-ARIA semantics plus `data-ui-role` and `data-ui-slot` attributes (never bind contracts to skin-specific prefixes like `m3-*` or `tg-*`):

- **Tier A (23 standard roles)**: `Button`, `IconButton`, `Toggle`, `Checkbox`, `Segmented`, `Tabs`, `Select`, `Slider`, `NumberInput`, `TextInput`, `TextArea`, `SearchBox`, `Dialog`, `Drawer`, `PopoverMenu`, `Toast`, `Badge`, `Card`, `Disclosure`, `SplitPane`, `TreeNav`, `DataTable`, `Progress`.
- **Tier B (3 degradable rich slots)**: `CodeEditor` (fallback `<textarea>`), `MathView` (fallback plain TeX), `Icon` (fallback monochrome symbol).
- **Tier C (4 domain canvas cores via `controllers.tierC`)**: `ImageCanvasViewport`, `NodeGraphCanvas`, `SymbolGridPad`, `HexGridView`.
- **Key Standard Slots**: `command-search`, `workspace`, `input`, `output`, `run`, `advanced-settings`, `education`, `home-options`, `home-options-trigger`.

### Non-Conflict Extension Namespace
Plugin-specific capabilities MUST be declared under `ext.<plugin-id>.*` (for example `ext.my-tui.scanlines: true`). Unknown `ext.*` keys are silently ignored by other UIs; standard contract keys cannot be overridden.

---

## 4. Headless 14-Route Controller API (`controllers`)

`mountShell` receives `controllers = createAppControllers({ engine, platform })`:

- `controllers.navigation`: `ready`, `getState()`, `navigate('#/...')`, `getCatalog()`, `search(q, { limit })`, `toggleFavorite(opId)`, `isFavorite(opId)`, `subscribe(fn)`.
- `controllers.drafts`: `saveDraft(key, record)`, `loadDraft(key)`, `clearDraft(key)`, `clearAllDrafts()` (enforces `secretPolicy` and forbids recent-op history).
- `controllers.routes`:
  1. `home`: `setInput(text)`, `setKey(key)`, `setTargets(list)`, `setStrength(level)`, `runDecode(opts)`, `cancel()`, `clear()`.
  2. `op`: `open(opId, { dir, input })`, `setDirection(dir)`, `setParam(k, v)`, `resetParams()`, `setInput(text)`, `setField(k, v)`, `setIo(patch)`, `run()`, `chainOutputToInput()`, `sendToRecipe()`, `buildReport()`.
  3. `recipe` & `nodes`: `addStep(opId, opts)`, `removeStep(i)`, `moveStep(from, to)`, `undo()`, `redo()`, `consumePendingHandoff()`, `bake()`, `exportJson({ includeInput })`, `loadNodeGraphCore()`.
  4. `gm`, `audit`, `gmeval`: `setSection(s)`, `setAuditTab(t)`, `runSelfTest()`, `runRsaAudit(raw)`, `runGmEval(input, params)`.
  5. `inspect`: `analyzeText(text)`, `loadHexView()`, `loadUnicodeNames()`, `loadConfusables()`.
  6. `codeimg`: `loadModel()`, `loadLayout()`, `loadRecognize()`.
  7. `quickconv`: `convertNumber(value)`, `loadProgCalc()`, `loadUnitTables()`, `loadDateCalc()`, `loadMoneyAmount()`.
  8. `all`: `listSections(query)`.
  9. `plugins`: `loadHost()`, `loadOfflinePacks()`, `loadMcpRuntime()`.
  10. `tools`: `probeBridge()`, `loadCatalog()`, `loadTokenizer()`.
  11. `about`: `getSummary()`.

---

## 5. Unified Boot Splash (`bootAppearance`)

```json
{
  "title": "My Custom UI",
  "bg": "#111318",
  "fg": "#e6edf3",
  "accent": "#6cb6ff"
}
```
The host validates and caches `bootAppearance` (< 2,048 bytes inline HTML, zero external requests) and tracks 4 monotonic marks (`skeletonPainted`, `engineReady`, `shellMounted`, `interactiveReady`). Loading splash is never treated as interactive readiness.

---

## 6. Minimal L1 Plugin Template (JSON / Local Import)

```json
{
  "id": "my-tui-theme",
  "name": "My TUI Theme",
  "version": "1.0.0",
  "level": "L1",
  "bootAppearance": { "title": "EBCrypto TUI", "bg": "#0b0f0c", "fg": "#d2f7d6", "accent": "#39d353" },
  "tokens": { "bg": "#0b0f0c", "accent": "#39d353" },
  "controls": {},
  "extensions": { "ext.my-tui-theme.cursor": "block" },
  "css": "html[data-ui-plugin=\"my-tui-theme\"] { --bg: #0b0f0c; --primary: #39d353; }"
}
```

## 7. Windows external UI packages

The existing Windows desktop host scans `plugins/<package>/plugin.json` beside the EXE and in the selected data directory. Scanning is read-only and never installs or executes a package.

```json
{
  "id": "local-paper",
  "kind": "ui",
  "name": "Local Paper",
  "version": "1.0.0",
  "apiVersion": 1,
  "entry": "skin.json"
}
```

`skin.json` contains the declarative L1 bundle shown above, with the same `id`. The desktop reader accepts at most 512 KiB of UTF-8 JSON; it rejects invalid IDs, traversal, symlinks/junctions, mismatched IDs and executable/L2 entries. In **Environment → UI Skin Plugins → Scan External plugins/ UI Skins**, select **Review and Import**, approve the risk dialog, then select the imported skin to reload. Cancelling leaves the UI registry and preferences unchanged. Imported bundles are cached by the shared local importer; rescanning does not automatically replace an installed version.

For seamless window chrome, provide paired `bg` / `on-surface` and `ui-surface-bg` / `ui-ink` values. The titlebar consumes the `--ui-*` roles. Choose complete, contrast-tested surface/foreground pairs rather than replacing a background alone.
