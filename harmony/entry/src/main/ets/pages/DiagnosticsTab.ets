/*
 * DiagnosticsTab.ets — Native ArkUI Tab 4: Live Host Capability Switchboard,
 * PlatformServices SysCap Diagnostics, WASM Rawfile Contracts, and Shared-Core Provenance.
 */

import { LengthMetrics } from '@kit.ArkUI';
import {
  getActiveAlgorithmHost,
  HostCapabilityProfile,
  NativeSharedCoreHost,
  WASM_RAWFILE_CONTRACTS,
  WasmRawfileContract,
} from '../contracts/AlgorithmHost';
import {
  collectPlatformDiagnostics,
  getActivePlatformServices,
  PlatformDiagnosticsReport,
  PlatformServicesBundle,
  ServiceDiagnosticItem,
} from '../contracts/PlatformServices';
import { SyncedCoreEntry } from '../generated/sharedCoreManifest';

@Component
export struct DiagnosticsTab {
  host: NativeSharedCoreHost = getActiveAlgorithmHost();
  services: PlatformServicesBundle = getActivePlatformServices();
  @Prop isDark: boolean = false;
  @Prop capWasm: boolean = false;
  @Prop capWorker: boolean = false;
  @Prop capCanvas: boolean = true;
  @Prop capCryptoRandom: boolean = true;
  @Prop capPromise: boolean = true;
  @Prop capBigInt: boolean = true;
  @Prop capNativeBridge: boolean = false;

  onCapabilitiesChanged: (profile: HostCapabilityProfile) => void = () => {};

  private bgPanel(): string {
    return this.isDark ? '#161B22' : '#FFFFFF';
  }

  private bgSubtle(): string {
    return this.isDark ? '#1E293B' : '#F8FAFC';
  }

  private mainText(): string {
    return this.isDark ? '#ECEDEE' : '#0F172A';
  }

  private mutedText(): string {
    return this.isDark ? '#94A3B8' : '#475569';
  }

  private borderHex(): string {
    return this.isDark ? '#334155' : '#E2E8F0';
  }

  private getDiagnosticsReport(): PlatformDiagnosticsReport {
    return collectPlatformDiagnostics(this.services);
  }

  private emitUpdated(
    wasmRuntime: boolean,
    workerThread: boolean,
    canvasImageData: boolean,
    cryptoRandomSource: boolean,
    promiseScheduler: boolean,
    bigInt: boolean,
    nativeBridge: boolean
  ): void {
    const profile: HostCapabilityProfile = {
      wasmRuntime,
      workerThread,
      canvasImageData,
      cryptoRandomSource,
      promiseScheduler,
      bigInt,
      nativeBridge,
    };
    this.onCapabilitiesChanged(profile);
  }

  @Builder
  private buildCapabilityChip(label: string, enabled: boolean, onToggle: (isOn: boolean) => void) {
    Row({ space: 6 }) {
      Text(label)
        .fontSize(12)
        .fontColor(this.mainText())
      Toggle({ type: ToggleType.Switch, isOn: enabled })
        .selectedColor('#2563EB')
        .onChange((isOn: boolean) => {
          onToggle(isOn);
        })
    }
    .padding({ left: 10, right: 8, top: 4, bottom: 4 })
    .backgroundColor(this.bgSubtle())
    .borderRadius(8)
    .border({ width: 1, color: this.borderHex() })
  }

  build() {
    Scroll() {
      Column({ space: 12 }) {
        // 1. Live Host Capability Switchboard
        Column({ space: 8 }) {
          Text('HostCapabilityProfile Switchboard')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())
          Text('Toggle capabilities to observe explicit UNSUPPORTED gating with zero silent fallback.')
            .fontSize(11)
            .fontColor(this.mutedText())

          Flex({ wrap: FlexWrap.Wrap, space: { main: LengthMetrics.vp(8), cross: LengthMetrics.vp(8) } }) {
            this.buildCapabilityChip('wasm-runtime', this.capWasm, (v: boolean) => {
              this.emitUpdated(v, this.capWorker, this.capCanvas, this.capCryptoRandom, this.capPromise, this.capBigInt, this.capNativeBridge);
            })
            this.buildCapabilityChip('worker-thread', this.capWorker, (v: boolean) => {
              this.emitUpdated(this.capWasm, v, this.capCanvas, this.capCryptoRandom, this.capPromise, this.capBigInt, this.capNativeBridge);
            })
            this.buildCapabilityChip('canvas-imagedata', this.capCanvas, (v: boolean) => {
              this.emitUpdated(this.capWasm, this.capWorker, v, this.capCryptoRandom, this.capPromise, this.capBigInt, this.capNativeBridge);
            })
            this.buildCapabilityChip('crypto-random-source', this.capCryptoRandom, (v: boolean) => {
              this.emitUpdated(this.capWasm, this.capWorker, this.capCanvas, v, this.capPromise, this.capBigInt, this.capNativeBridge);
            })
            this.buildCapabilityChip('promise-scheduler', this.capPromise, (v: boolean) => {
              this.emitUpdated(this.capWasm, this.capWorker, this.capCanvas, this.capCryptoRandom, v, this.capBigInt, this.capNativeBridge);
            })
            this.buildCapabilityChip('bigint', this.capBigInt, (v: boolean) => {
              this.emitUpdated(this.capWasm, this.capWorker, this.capCanvas, this.capCryptoRandom, this.capPromise, v, this.capNativeBridge);
            })
            this.buildCapabilityChip('native-bridge', this.capNativeBridge, (v: boolean) => {
              this.emitUpdated(this.capWasm, this.capWorker, this.capCanvas, this.capCryptoRandom, this.capPromise, this.capBigInt, v);
            })
          }
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 2. PlatformServices SysCap & Boundary Diagnostics
        Column({ space: 8 }) {
          Text('PlatformServices Capability Diagnostics')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())

          Text(
            `Lifecycle: ${this.getDiagnosticsReport().lifecycleState} · ` +
            `File Budget: ${Math.floor(this.getDiagnosticsReport().maxBinaryFileBytes / (1024 * 1024))} MiB · ` +
            `Secret Persistence Guard: ON`
          )
            .fontSize(11)
            .fontColor(this.mutedText())

          ForEach(this.getDiagnosticsReport().services, (item: ServiceDiagnosticItem) => {
            Column({ space: 2 }) {
              Row({ space: 6 }) {
                Text(item.service)
                  .fontSize(13)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.mainText())
                  .layoutWeight(1)
                Text(item.available ? 'READY' : 'UNAVAILABLE')
                  .fontSize(10)
                  .fontWeight(FontWeight.Bold)
                  .fontColor('#FFFFFF')
                  .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                  .backgroundColor(item.available ? '#16794B' : '#B26A00')
                  .borderRadius(4)
              }
              .width('100%')
              Text(`SysCap: ${item.syscap}`)
                .fontSize(10)
                .fontColor(this.mutedText())
              Text(item.policyNote)
                .fontSize(11)
                .fontColor(this.mutedText())
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(8)
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
          }, (item: ServiceDiagnosticItem) => item.service)
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 3. WASM Rawfile Contracts
        Column({ space: 6 }) {
          Text('WASM Rawfile Contracts (Gated)')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())

          ForEach(WASM_RAWFILE_CONTRACTS, (wc: WasmRawfileContract) => {
            Column({ space: 2 }) {
              Text(`${wc.opId} · ${wc.status}`)
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.mainText())
              Text(`rawfile: ${wc.rawfilePath} (requires ${wc.requiredCapability})`)
                .fontSize(10)
                .fontColor('#B26A00')
              Text(wc.note)
                .fontSize(11)
                .fontColor(this.mutedText())
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(8)
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
          }, (wc: WasmRawfileContract) => wc.opId)
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 4. Single-Source Shared-Core Provenance
        Column({ space: 6 }) {
          Text('Shared-Core Provenance (Zero Manual Fork)')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())
          Text(
            `Core v${this.host.getProvenance().appVersion} · ` +
            `Upstream Registry Ops: ${this.host.getProvenance().totalRegistryOps} · ` +
            `Synced Modules: ${this.host.getProvenance().syncedCoreFiles.length}`
          )
            .fontSize(12)
            .fontColor(this.mutedText())
          Text(`Provenance SHA-256: ${this.host.getProvenance().provenanceSha256}`)
            .fontSize(10)
            .fontColor(this.mutedText())
            .wordBreak(WordBreak.BREAK_ALL)

          ForEach(this.host.getProvenance().syncedCoreFiles, (entry: SyncedCoreEntry) => {
            Row({ space: 6 }) {
              Text(entry.sourceRelativePath)
                .fontSize(11)
                .fontColor(this.mainText())
                .layoutWeight(1)
              Text(entry.transformRule === 'verbatim-byte-equal' ? 'VERBATIM' : 'AUDITED')
                .fontSize(9)
                .fontColor(entry.transformRule === 'verbatim-byte-equal' ? '#16794B' : '#1D4ED8')
              Text(entry.sourceSha256.substring(0, 10))
                .fontSize(10)
                .fontColor(this.mutedText())
            }
            .width('100%')
            .padding({ top: 2, bottom: 2 })
          }, (entry: SyncedCoreEntry) => entry.sourceRelativePath)

          Divider().color(this.borderHex())
          Text('Build Honesty: unsigned debug HAP only (signedHap=false, deviceTested=false, emulatorTested=false).')
            .fontSize(11)
            .fontColor('#B26A00')
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })
      }
      .width('100%')
      .padding(12)
    }
    .width('100%')
    .height('100%')
  }
}
