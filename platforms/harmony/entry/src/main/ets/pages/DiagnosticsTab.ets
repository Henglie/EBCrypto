/*
 * DiagnosticsTab.ets — Native ArkUI Tab 4: Live Host Capability Switchboard,
 * PlatformServices SysCap Diagnostics, Honest Capability-Tier Coverage Breakdown,
 * WASM Rawfile Contracts, and Searchable Single-Source Shared-Core Provenance.
 */

import { LengthMetrics } from '@kit.ArkUI';
import {
  CapabilityTierSummary,
  CategorySummary,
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
  @Prop breakpoint: string = 'compact';
  @Prop windowWidthVp: number = 360;
  @Prop capWasm: boolean = false;
  @Prop capWorker: boolean = false;
  @Prop capCanvas: boolean = true;
  @Prop capCryptoRandom: boolean = true;
  @Prop capPromise: boolean = true;
  @Prop capBigInt: boolean = true;
  @Prop capNativeBridge: boolean = false;

  onCapabilitiesChanged: (profile: HostCapabilityProfile) => void = () => {};

  @State moduleFilter: string = '';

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

  private getFilteredModules(): SyncedCoreEntry[] {
    const all = this.host.getProvenance().syncedCoreFiles;
    const q = this.moduleFilter.trim().toLowerCase();
    if (q.length === 0) {
      return all;
    }
    const out: SyncedCoreEntry[] = [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].sourceRelativePath.toLowerCase().includes(q) || all[i].sourceSha256.toLowerCase().includes(q)) {
        out.push(all[i]);
      }
    }
    return out;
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
          Row({ space: 8 }) {
            Text('HostCapabilityProfile Switchboard')
              .fontSize(15)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.mainText())
              .layoutWeight(1)
            Text(`${this.breakpoint.toUpperCase()} · ${Math.round(this.windowWidthVp)}vp`)
              .fontSize(10)
              .fontWeight(FontWeight.Bold)
              .fontColor('#1D4ED8')
              .backgroundColor('#EFF6FF')
              .padding({ left: 6, right: 6, top: 2, bottom: 2 })
              .borderRadius(4)
          }
          .width('100%')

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

        // 2. Honest Capability-Tier Coverage & Category Breakdown
        Column({ space: 8 }) {
          Text('Native Capability-Tier Stratification')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())
          Text(
            `Bound Bridge Ops: ${this.host.getBoundBridgeOpCount()} · ` +
            `Catalog Synced Ops: ${this.host.getSyncedOpCount()} · ` +
            `Detectors: ${this.host.getDetectorOpCount()} · ` +
            `Bilingual Edu: ${this.host.getEduBilingualCount()}/${this.host.getEduCoverageCount()} · ` +
            `Categories: ${this.host.listCategories().length}`
          )
            .fontSize(11)
            .fontColor(this.mutedText())

          ForEach(this.host.getTierSummaries(), (tier: CapabilityTierSummary) => {
            Column({ space: 2 }) {
              Row({ space: 6 }) {
                Text(`${tier.label} (${tier.count})`)
                  .fontSize(12)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.mainText())
                  .layoutWeight(1)
                Text(tier.status)
                  .fontSize(9)
                  .fontWeight(FontWeight.Bold)
                  .fontColor('#FFFFFF')
                  .padding({ left: 6, right: 6, top: 2, bottom: 2 })
                  .backgroundColor(tier.status === 'ACTIVE' ? '#16794B' : '#B26A00')
                  .borderRadius(4)
              }
              .width('100%')
              Text(tier.note)
                .fontSize(11)
                .fontColor(this.mutedText())
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(8)
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
          }, (tier: CapabilityTierSummary) => tier.tier)

          Text('Synced Category Coverage')
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.mainText())

          Flex({ wrap: FlexWrap.Wrap, space: { main: LengthMetrics.vp(6), cross: LengthMetrics.vp(6) } }) {
            ForEach(this.host.listCategories(), (cat: CategorySummary) => {
              Text(`${cat.nameZh} · ${cat.opCount}`)
                .fontSize(10)
                .fontColor(this.mainText())
                .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                .backgroundColor(this.bgSubtle())
                .borderRadius(6)
                .border({ width: 1, color: this.borderHex() })
            }, (cat: CategorySummary) => cat.id)
          }
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding(12)
        .backgroundColor(this.bgPanel())
        .borderRadius(12)
        .border({ width: 1, color: this.borderHex() })

        // 3. PlatformServices SysCap & Boundary Diagnostics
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

        // 4. WASM Rawfile Contracts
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

        // 5. Single-Source Shared-Core SHA-256 Provenance
        Column({ space: 6 }) {
          Text('Shared-Core Provenance (Zero Manual Fork)')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.mainText())
          Text(
            `Core v${this.host.getProvenance().appVersion} · ` +
            `Upstream Registry Ops: ${this.host.getProvenance().totalRegistryOps} · ` +
            `Synced Native Ops: ${this.host.getProvenance().syncedOpCount} · ` +
            `Edu Cards: ${this.host.getProvenance().eduOpCount} (${this.host.getProvenance().eduBilingualCount} EN) · ` +
            `Synced Modules: ${this.host.getProvenance().syncedCoreFiles.length}`
          )
            .fontSize(11)
            .fontColor(this.mutedText())
          Text(`Provenance SHA-256: ${this.host.getProvenance().provenanceSha256}`)
            .fontSize(10)
            .fontColor(this.mutedText())
            .wordBreak(WordBreak.BREAK_ALL)

          TextInput({ placeholder: 'Filter synced core modules or SHA-256 prefix...', text: this.moduleFilter })
            .width('100%')
            .height(34)
            .fontSize(12)
            .fontColor(this.mainText())
            .backgroundColor(this.bgSubtle())
            .borderRadius(8)
            .border({ width: 1, color: this.borderHex() })
            .onChange((val: string) => {
              this.moduleFilter = val;
            })

          List({ space: 2 }) {
            ForEach(this.getFilteredModules(), (entry: SyncedCoreEntry) => {
              ListItem() {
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
                .padding({ top: 3, bottom: 3 })
              }
            }, (entry: SyncedCoreEntry) => entry.sourceRelativePath)
          }
          .width('100%')
          .height(220)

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
