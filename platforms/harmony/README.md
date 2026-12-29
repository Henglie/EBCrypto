# EBCTF CodeBox — HarmonyOS Native Stage-Model Workbench (`0.2.0`)

Isolated native HarmonyOS Stage-model ArkUI module (`API 26 / HarmonyOS 26.0.0`, `hvigor 6.26.9`).

## Architecture Principles

1. **100% Native Declarative ArkUI (Zero Embedded Browser Containers)**
   - Built with Stage-model `UIAbility` (`EntryAbility.ets`), native `Tabs`, `List`, `TextInput`, `TextArea`, `Toggle`, `Button`, `PasteButton`, and `Canvas` (`QrMatrixView.ets`).
   - Multi-device responsive layout via window width breakpoints (`Compact` < 600vp phone, `Medium` 600–839vp foldable, `Expanded` >= 840vp tablet / 2-in-1 with left navigation rail and dual-pane Workbench/Recipe) plus system light/dark color resources (`resources/base/element/color.json` & `resources/dark/element/color.json`).
   - Multi-tab workbench structure:
     - **Home (`HomeTab.ets`)**: Live synced coverage metrics, offline pure-JS Smart Auto-Detect powered by **263 core detectors** with live decode previews and 2-layer decode chain heuristics (one-tap jump to Workbench with input prefilled), 27 category chips with counts, bilingual Chinese/English catalog search, persisted favorites pinned on top & recent non-sensitive op IDs.
     - **Workbench (`WorkbenchTab.ets`)**: Full single-source execution across **833 synced pure-JS & platform-adapter operations** plus gated classify-only operations, native bilingual **Algorithm Info / Edu Sheet (`EduSheetModal.ets`)** covering 838 operations (837 bilingual ZH/EN plain-text sections, zero HTML), instant searchable op switcher, `DirectionSwitch`, live input/output char & UTF-8 byte counters, Output → Input swap, dynamic `ParamRow` schema editor, API 12+ `PasteButton` security component + `TextArea.onPaste`, `<= 16 MiB` binary file import/export (`@kit.CoreFileKit`), native `QrMatrixView` canvas rendering, and explicit `UNSUPPORTED` / `ERROR` / `CANCELLED` cards.
     - **Recipe (`RecipeTab.ets`)**: Full-catalog multi-step recipe pipeline builder (searchable step picker over all synced ops, presets including `Base64 → SHA-256`, `Base32 → SM3`, `AES-128-ECB → Base64`, `GZIP Roundtrip`, `URL → Base64 → SHA-512`, `QR Gen → QR Decode`) with step reordering, cooperative cancellation between steps, and intermediate result timeline.
     - **Platform (`DiagnosticsTab.ets`)**: Live `HostCapabilityProfile` 7-capability switchboard, responsive breakpoint telemetry, `PlatformServices` SysCap (`canIUse`) diagnostics, honest capability-tier stratification (Native Pure-JS / Platform Adapter / WASM-Gated / Worker-Gated / Bridge-Gated), WASM rawfile contracts, and searchable single-source SHA-256 provenance across all **411 synced `src/core/` modules**.

2. **Single Source of Truth (`src/core/`, `src/core/edu*/`, & `src/i18n/`)**
   - Zero hand-copied algorithm forks. All generated files under `entry/src/main/ets/generated/` (`sharedCoreManifest.ts`, `sharedCoreBridge.js/.d.ts`, `sharedCoreEdu.js/.d.ts`, `core-sync/*.js`) are deterministically emitted by `scripts/sync_shared_core.mjs` from read-only `../../src/core/` and `../../src/i18n/` with SHA-256 provenance verification (`--verify`) and double-run byte idempotency.
   - Zero-fork pure-JS WebCrypto fallback adapter inside `sharedCoreBridge.js` delegates `digest`/`HMAC`/`verify`/`AES-GCM`/`PBKDF2`/`HKDF`/`deriveKey` strictly to synced `src/core/` primitives (`tlsKeyDerive.js`, `modern.js`, `aeadModes.js`) when running on ArkRuntime without `crypto.subtle`.

3. **Platform Service & Security Boundaries (`PlatformServices.ets`)**
   - Cross-device `canIUse(...)` SysCap guards across `@kit.CryptoArchitectureKit`, `@kit.BasicServicesKit` (`pasteboard`, `zlib`), `@kit.ArkData` (`preferences`), and `@kit.CoreFileKit` (`fileIo`, `picker`).
   - API 12+ clipboard policy: `writeClipboard` writes via `SystemPasteboard`; `readClipboard` returns `REQUIRES_PASTE_BUTTON` unless fed via an explicit user paste boundary (zero restricted background `pasteboard.getData()` calls).
   - `StorageService` persists favorites, recent op IDs, theme mode, and non-sensitive recipes only; sensitive keys (`key`, `secret`, `password`, `passphrase`, `private`, `seed`, `token`, `mnemonic`) are hard-refused.
   - `FileService` enforces `file://docs/` URI allowlisting, a `<= 16 MiB` binary budget, and deterministic file descriptor cleanup on error/background/destroy.
   - `CompressionService` (`HarmonyZlibAdapter`) provides RFC 1952 GZIP (`windowBits=31`), RFC 1950 zlib (`windowBits=15`), and raw deflate (`windowBits=-15`) via `@kit.BasicServicesKit`.
   - Zero network permissions declared in `entry/src/main/module.json5`.

## Build & Sync Commands

```bash
# 1. Regenerate deterministic single-source shared-core artifacts
node platforms/harmony/scripts/sync_shared_core.mjs
node platforms/harmony/scripts/sync_shared_core.mjs --verify

# 2. Offline unsigned debug HAP compilation (automatically stages into ASCII build root)
node platforms/harmony/scripts/build_unsigned_hap.mjs
```

## Build & Verification Honesty

- Offline builds produce an **unsigned** debug HAP (`signed: false`, `enableSignTask: false`).
- Real-device and emulator execution require HarmonyOS signing profiles and a provisioned target device (`deviceTested: false`, `emulatorTested: false`).
