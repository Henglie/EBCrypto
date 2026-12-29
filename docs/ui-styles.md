# Official UI stylesheet ownership

The default shell loads three editable source files, in this order:

1. `src/ui/tokens.css`: default and named-theme design tokens, semantic colour roles, typography, geometry and motion values.
2. `src/ui/primitives.css`: control appearance, visual states, focus, motion, typography and surfaces.
3. `src/ui/shell.css`: grid/flex layout, sizing, spacing, scrolling and responsive placement.

The former synchronous patch stylesheets are retired. They must not be recreated or added back to the HTML entry. Dedicated canvas/image viewers retain lazily loaded adapters; those adapters consume the same tokens. Fonts and the optional formula renderer keep their own resource stylesheets.

## Maintenance

Edit the three source files directly. There is no CSS build step or runtime import chain. `tools/consolidate_ui_styles.mjs` is a one-time recovery/migration utility; it reads archived originals and is not a development build command.

The migration keeps selector specificity, conditional contexts, different-value browser fallbacks, shorthand ordering and source order within each property family. Exact repeated declarations in the same selector/conditional context are removed. Layout rules belong in `shell.css`; visual changes belong in `primitives.css`; theme values belong in `tokens.css`.

Do not reintroduce the retired continuous-corner SVG paint runtime. Continuous corners are a progressive CSS geometry enhancement; semantic circles and capsules remain circles and capsules.

## Verification

`tools/ui_styles_check.mjs` runs an isolated local HTTP server and fresh browser profile. It captures desktop/narrow, light/dark route screenshots, compares computed styles against the archived pre-migration cascade, checks missing CSS/JS, performs a real Base64 Live Bake and verifies the editor focus surface remains stable. Use `--channel msedge` and `--channel chrome`. This check does not substitute for manual visual acceptance or native desktop acceptance.
