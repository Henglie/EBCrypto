# Settings disclosure acceptance

Applies to Home and the standard operation workbench in both official browser UIs.
The interaction follows `DESIGN.md` and the project UI/accessibility requirements.

## Required behavior

1. Home uses a **Decode settings** button. The operation workbench uses an
   **Advanced settings** button. Labels describe the destination; neither uses
   the combined “Advanced settings / More” label or a native disclosure summary.
2. Settings start collapsed. One click expands the associated region directly
   below its button row; another click collapses it. Content remains in its
   original document-flow container. It is never a fixed/absolute popover,
   detached dialog, backdrop or nested scrolling surface.
3. Opening does not move focus. Enter and Space activate the native button.
   Tab follows document order into the expanded controls. Collapsed controls
   are hidden and inert. Escape within the region closes it and returns focus
   to its button, unless a child control has already handled that key.
4. Clicking outside, scrolling, resizing or changing a setting does not close
   the region. Repeated and interrupted toggles end in the latest requested
   state. Collapse/reopen preserves values and control node identity.
5. The button exposes `aria-expanded` and `aria-controls`; its target is a named
   region. An expanded chevron provides a non-color state indication.
   The operation settings button is horizontally centered in its parameter
   container at every supported width.
6. The normal UI uses the shared reversible disclosure spring and the existing
   in-app reduced-motion preference. The minimal UI uses native controls and
   immediate visibility changes.

## Home hierarchy

- File import is one icon button inside the input editor toolbar, with a
  localized accessible name and tooltip. There is no separate upload action
  below the editor and no visible native file picker row.
- The action row contains Decode settings and the primary decode action.
  Optional targets, key, strength and batch actions are inside the disclosure.
- Target input, target chips, mode track and key field have no decorative
  outlines in normal contrast. Focus changes the field surface; explicit high
  contrast may restore boundaries. Action buttons use intrinsic content width
  instead of stretching across the settings panel or narrow viewport.
- Home does not render duplicate navigation cards, pinned shortcuts, shortcut
  customization, “More ways to work” or “More workbenches”. Navigation belongs
  to the menu.

## Verification matrix

- Both UIs in Edge and Chrome; Chinese and English labels.
- Desktop at 1440 CSS px and narrow layouts at 390 and 320 CSS px; LTR and RTL;
  light/dark and normal/reduced motion.
- Real click, keyboard, focus, value retention, external click and repeated
  toggle checks. File chooser opening is verified through the toolbar button.
- Confirm a representative Base64 operation still produces the expected
  decoded text after advanced settings are edited and collapsed.
- No page errors, horizontal overflow, input obstruction or orphaned settings
  regions after navigation. Advanced parameter editors retain full-width rows.
  Capture fully settled collapsed/expanded screenshots; faded transitional
  screenshots cannot serve as final visual evidence.
- Run architecture, motion ownership, bilingual key consistency and resource
  manifest checks. Regenerate offline assets twice and verify idempotence.

Automated browser checks and screenshots are evidence for this scope. Human
visual approval, physical mobile devices and untested engines are recorded
separately and are not implied by automation passing.

## Final gate

Run `py -3.11 tools/settings_disclosure_gate.py --output <evidence directory>`
after the last product edit. It runs the complete scoped acceptance suite,
both browser channels, the existing presentation/controller regressions,
architecture/motion/i18n/resource checks and twice-generated manifest equality.
Any failure or source drift fails the gate; retain logs and rerun after fixing.
