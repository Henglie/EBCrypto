# EBCTF CodeBox — HarmonyOS Native Stage-Model Workbench

Isolated native HarmonyOS Stage-model ArkUI module (`API 26 / HarmonyOS 26.0.0`, `hvigor 6.26.9`).

## Architecture Principles

1. **100% Native Declarative ArkUI (Zero Embedded Browser Containers)**
   - Built with Stage-model `UIAbility` (`EntryAbility.ets`), native `Tabs`, `List`, `TextInput`, `TextArea`, `Toggle`, `Button`, `PasteButton`, and `Canvas` (`QrMatrixView.ets`).
   - Multi-tab workbench structure:
     - **Home (`HomeTab.ets`)**: Offline smart quick-detect, keyword/category filter, persisted favorites & recent non-sensitive op IDs, one-tap jump to Workbench.
     - **Workbench (`WorkbenchTab.ets`)**: Full operation execution across representative and classify-only operations, `DirectionSwitch`, dynamic `ParamRow` schema editor, API 12+ `PasteButton` security component, `<= 16 MiB` binary file picker, native `QrMatrixView` canvas rendering, and explicit `UNSUPPORTED` / `ERROR` / `CANCELLED` cards.
     - **Recipe (`RecipeTab.ets`)**: Multi-step recipe pipeline builder (`Base64 → SHA-256`, `Base32 → SM3`, `AES-128-ECB → Base64`, `GZIP Roundtrip`) with step reordering, cooperative cancellation between steps, and intermediate result timeline.
     - **Platform (`DiagnosticsTab.ets`)**: Live `HostCapabilityProfile` switchboard, `PlatformServices` SysCap diagnostics, WASM rawfile contracts, and single-source shared-core provenance.

2. **Single Source of Truth (`src/core/`)**
   - Zero hand-copied algorithm forks. All generated files under `entry/src/main/ets/generated/` are deterministically emitted by `scripts/sync_shared_core.mjs` from read-only `../src/core/` with SHA-256 provenance verification (`--verify`).

3. **Platform Service & Security Boundaries (`PlatformServices.ets`)**
   - Cross-device `canIUse(...)` SysCap guards across `@kit.CryptoArchitectureKit`, `@kit.BasicServicesKit` (`pasteboard`, `zlib`), `@kit.ArkData` (`preferences`), and `@kit.CoreFileKit` (`fileIo`, `picker`).
   - API 12+ clipboard policy: `writeClipboard` writes via `SystemPasteboard`; `readClipboard` returns `REQUIRES_PASTE_BUTTON` unless fed via an ArkUI `PasteButton` security component.
   - `StorageService` persists favorites, recent op IDs, and non-sensitive recipes only; sensitive keys (`key`, `secret`, `password`, `passphrase`, `private`, `seed`, `token`, `mnemonic`) are refused.
   - `FileService` enforces `file://docs/` URI allowlisting, a `<= 16 MiB` binary budget, and deterministic file descriptor cleanup on error/background/destroy.
   - Zero network permissions declared in `entry/src/main/module.json5`.

## Build & Sync Commands

```bash
# 1. Regenerate deterministic single-source shared-core artifacts
node harmony/scripts/sync_shared_core.mjs
node harmony/scripts/sync_shared_core.mjs --verify

# 2. Offline unsigned debug HAP compilation (automatically stages into ASCII build root)
node harmony/scripts/build_unsigned_hap.mjs
```

## Build & Verification Honesty

- Offline builds produce an **unsigned** debug HAP (`signed: false`, `enableSignTask: false`).
- Real-device and emulator execution require HarmonyOS signing profiles and a provisioned target device (`deviceTested: false`, `emulatorTested: false`).
