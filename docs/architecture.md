# Application boundaries

Most operations run locally in JavaScript in the browser or a Worker. Python and
the native launcher serve static files and provide optional local tool services.
They are not a required calculation backend for the browser algorithms. CLI and
MCP entry points call the same calculation modules.

| Layer | Responsibility | Dependency direction |
| --- | --- | --- |
| `src/core/` | Algorithms, operation contracts and registration | No UI components or display fonts |
| `src/ui/` shared controls and motion | DOM, accessibility, theme and interaction | Values, elements and callbacks supplied by callers |
| `src/main.js` and feature views | Routing, drafts, operation selection and result presentation | Compose core and UI |
| `src/ui/fonts.css`, `fontLoader.js`, `public/fonts/` | Optional display glyphs | UI only; system fonts provide fallback |
| Python/native launcher, bridge, CLI and MCP | Static serving and optional local capabilities | Calculation/services without visual assets |

`navigationMotion.js` does not know operation IDs, algorithm families or draft
storage. The application decides whether an action changes pages. Selecting an
algorithm within the current family updates the selection without replaying page
entry. Calculation cancellation and draft restoration are independent of animation
duration and reduced-motion preferences.

The application also supplies the page regions in reading order. Desktop
workbench columns enter together; stacked workbenches reveal configuration and
data regions in sequence, with input/output kept together. The motion module
only receives DOM regions and applies opacity, without moving the layout or
knowing the page type. Package and font views update stable controls through
their existing service callbacks; their motion does not control service timing.

`anchoredMenu.js`, `controlFeedback.js` and `clipboard.js` similarly receive DOM
elements, text and callbacks. They do not import algorithms or language tables.
The caller supplies localized messages and validates whether asynchronous work
still belongs to the current editor. Clipboard permissions and calculation
outcomes are resolved before success feedback is shown.

Persistent action status is also caller supplied: the generic feedback helper
accepts a DOM live region and message callbacks without importing plugin or
localization modules. The extension view owns mutation serialization and registry
notifications; it preserves editors and refreshes its lists after an action. Its
session owner survives route disposal so a newly mounted view cannot race an
unfinished import. This serializes actions from this view, not every possible
external plugin-host caller or separate browser tab.
Plugin activation and import semantics stay in the plugin host. Leaving the view
does not roll back an already requested activation, but its old control cannot
report into the next page.

The selected interface dictionary resolves alongside draft restoration before
interactive startup. Optional education content loads separately and updates its
own card, preserving live editors and control focus when it arrives.

Removing a display font can change glyph coverage and text layout, but must not
change calculation results. Algorithm dictionaries, symbol tables and byte mappings
are calculation data and must not be removed with display assets. Packaging and
offline manifests must still describe the resources included in that distribution.

The shared UI is not yet a complete separately distributed component library.
Feature views still compose operation-specific behavior, and the separate UI
project does not replace the current implementation. A complete extraction needs
explicit entry points for controls, theme, icons and optional fonts, with adapters
for application persistence and localization.

Run `node tools/architecture_check.mjs` to verify actual core and shared-component
import boundaries. Browser checks must additionally cover missing fonts, Workers,
focus, reduced motion and calculation through the visible UI. Import isolation is
not proof that every registered operation has been exercised.
